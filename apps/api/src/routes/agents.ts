import { randomUUID } from 'node:crypto';
import {
  AgentRunReplayResponseSchema,
  DynamicRubricSchema,
  RunAgentRequestSchema,
  SseAgentEventSchema,
  SYSTEM_DEFAULT_MODELS,
  type AgentRunReplayResponse,
  type AgentRunSummary,
  type DynamicRubric,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { Router, type RequestHandler } from 'express';
import {
  runAgentPipeline,
  type RunAgentPipelineParams,
} from '../agents/pipeline.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../lib/errors.js';
import { SseBroker, sseBroker } from '../lib/sseBroker.js';
import { agentRateLimit } from '../middleware/rateLimit.js';
import {
  createWorkspaceMiddleware,
  lookupWorkspaceInSupabase,
  type WorkspaceLookupFn,
  type WorkspaceRecord,
} from '../middleware/workspace.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AgentsRouteDeps {
  lookupWorkspace: WorkspaceLookupFn;
  rateLimitMiddleware: RequestHandler;
  broker: SseBroker;
  createRunRecord: (input: {
    runId: string;
    workspace: WorkspaceRecord;
    goalPrompt: string;
    scoreThreshold: number;
    docMode: 'UPLOADED_PDF' | 'FILLED_DOCX' | 'AI_PDF';
  }) => Promise<void>;
  listRuns: (workspaceId: string) => Promise<AgentRunSummary[]>;
  getRunById: (
    workspaceId: string,
    runId: string,
  ) => Promise<AgentRunReplayResponse['run'] | null>;
  runPipeline: (
    params: RunAgentPipelineParams,
    emit: (event: SseAgentEvent) => void,
  ) => Promise<unknown>;
}

function normalizeRunRow(row: Record<string, unknown>): AgentRunReplayResponse['run'] {
  const rawRubric = row.dynamic_rubric_json;
  const parsedRubric = rawRubric ? DynamicRubricSchema.safeParse(rawRubric) : null;
  const dynamicRubric: DynamicRubric | null = parsedRubric?.success ? parsedRubric.data : null;

  const rawSubtasks = Array.isArray(row.subtasks_json)
    ? row.subtasks_json.filter((item): item is string => typeof item === 'string')
    : [];

  const rawTrace = Array.isArray(row.tool_trace_json)
    ? row.tool_trace_json
        .map((item) => {
          const normalizedItem =
            item && typeof item === 'object'
              ? { payload: {}, ...(item as Record<string, unknown>) }
              : item;
          return SseAgentEventSchema.safeParse(normalizedItem);
        })
        .filter((parsed) => parsed.success)
        .map((parsed) => parsed.data)
    : [];

  const rawTokenUsage =
    row.token_usage_json && typeof row.token_usage_json === 'object'
      ? (row.token_usage_json as Record<string, unknown>)
      : {};

  return AgentRunReplayResponseSchema.shape.run.parse({
    id: String(row.id),
    workspace_id: String(row.workspace_id),
    goal_prompt: String(row.goal_prompt ?? ''),
    dynamic_rubric_json: dynamicRubric,
    score_threshold: Number(row.score_threshold ?? 65),
    doc_mode: row.doc_mode,
    subtasks_json: rawSubtasks,
    tool_trace_json: rawTrace,
    token_usage_json: rawTokenUsage,
    estimated_cost_idr: Number(row.estimated_cost_idr ?? 0),
    model_source: row.model_source ?? 'SYSTEM',
    model_used: String(row.model_used ?? SYSTEM_DEFAULT_MODELS.reasoning),
    data_source: row.data_source ?? 'GOOGLE_PLACES',
    duration_ms:
      row.duration_ms === null || row.duration_ms === undefined
        ? null
        : Number(row.duration_ms),
    status: row.status ?? 'COMPLETED',
    created_at: String(row.created_at ?? new Date().toISOString()),
  });
}

function createSupabaseAgentsDeps(): AgentsRouteDeps {
  return {
    lookupWorkspace: lookupWorkspaceInSupabase,
    rateLimitMiddleware: agentRateLimit,
    broker: sseBroker,
    async createRunRecord(input) {
      const supabase = requireSupabaseAdmin();
      const modelSource = input.workspace.byok_enabled ? 'BYOK' : 'SYSTEM';
      const modelUsed = input.workspace.byok_enabled
        ? input.workspace.byok_reasoning_model || 'byok-reasoning'
        : SYSTEM_DEFAULT_MODELS.reasoning;

      const { error } = await supabase.from('agent_runs').insert({
        id: input.runId,
        workspace_id: input.workspace.id,
        goal_prompt: input.goalPrompt,
        score_threshold: input.scoreThreshold,
        doc_mode: input.docMode,
        subtasks_json: [],
        tool_trace_json: [],
        token_usage_json: {},
        estimated_cost_idr: 0,
        model_source: modelSource,
        model_used: modelUsed,
        data_source: 'GOOGLE_PLACES',
        status: 'RUNNING',
      });

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat sesi eksekusi agen.');
      }
    },
    async listRuns(workspaceId) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('agent_runs')
        .select(
          'id, workspace_id, goal_prompt, score_threshold, doc_mode, model_source, model_used, data_source, estimated_cost_idr, duration_ms, status, created_at',
        )
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat riwayat eksekusi agen.');
      }

      return (data ?? []).map((row) => ({
        id: String(row.id),
        workspace_id: String(row.workspace_id),
        goal_prompt: String(row.goal_prompt),
        score_threshold: Number(row.score_threshold ?? 65),
        doc_mode: row.doc_mode as AgentRunSummary['doc_mode'],
        model_source: row.model_source as AgentRunSummary['model_source'],
        model_used: String(row.model_used),
        data_source: row.data_source as AgentRunSummary['data_source'],
        estimated_cost_idr: Number(row.estimated_cost_idr ?? 0),
        duration_ms:
          row.duration_ms === null || row.duration_ms === undefined
            ? null
            : Number(row.duration_ms),
        status: row.status as AgentRunSummary['status'],
        created_at: String(row.created_at),
      }));
    },
    async getRunById(workspaceId, runId) {
      if (!UUID_REGEX.test(runId)) {
        return null;
      }

      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('agent_runs')
        .select('*')
        .eq('id', runId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') {
          return null;
        }
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membaca detail eksekusi agen.');
      }

      if (!data) return null;
      return normalizeRunRow(data as Record<string, unknown>);
    },
    runPipeline: (params, emit) => runAgentPipeline(params, emit),
  };
}

export function createAgentsRouter(customDeps?: Partial<AgentsRouteDeps>): Router {
  const defaultDeps = createSupabaseAgentsDeps();
  const deps: AgentsRouteDeps = {
    ...defaultDeps,
    ...customDeps,
  };

  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });
  const requireWsAllowQuery = createWorkspaceMiddleware({
    allowQueryParam: true,
    lookupWorkspace: deps.lookupWorkspace,
  });

  router.post('/run', requireWs, deps.rateLimitMiddleware, async (req, res, next) => {
    try {
      const payload = RunAgentRequestSchema.parse(req.body);
      const workspace = req.workspace!;
      const runId = randomUUID();

      await deps.createRunRecord({
        runId,
        workspace,
        goalPrompt: payload.goalPrompt,
        scoreThreshold: payload.scoreThreshold,
        docMode: payload.docMode,
      });

      const pipelineParams: RunAgentPipelineParams = {
        runId,
        workspace,
        goalPrompt: payload.goalPrompt,
        scoreThreshold: payload.scoreThreshold,
        docMode: payload.docMode,
        uploadedDocId: payload.uploadedDocId ?? undefined,
        useDefaultTemplate: payload.useDefaultTemplate,
        channel: payload.channel,
      };

      void deps
        .runPipeline(pipelineParams, (event) => {
          deps.broker.publish(runId, event);
        })
        .catch((err) => {
          const message =
            err instanceof Error ? err.message : 'Kegagalan fatal pada pipeline agen.';
          deps.broker.publish(runId, {
            type: 'ERROR',
            timestamp: new Date().toISOString(),
            agent: 'Pipeline Controller',
            status: 'error',
            payload: { code: 'INTERNAL_ERROR', message },
          });
        })
        .finally(() => {
          deps.broker.markFinished(runId);
        });

      res.status(202).json({
        runId,
        status: 'RUNNING',
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/runs', requireWs, async (req, res, next) => {
    try {
      const runs = await deps.listRuns(req.workspaceId!);
      res.status(200).json(runs);
    } catch (err) {
      next(err);
    }
  });

  router.get('/runs/:id/stream', requireWsAllowQuery, async (req, res, next) => {
    try {
      const runId = String(req.params.id ?? '');
      const run = await deps.getRunById(req.workspaceId!, runId);
      if (!run) {
        throw new AppError(404, 'NOT_FOUND', 'Eksekusi agen tidak ditemukan.');
      }

      if (deps.broker.hasChannel(runId) || run.status === 'RUNNING') {
        deps.broker.attachSseStream(req, res, runId);
        return;
      }

      deps.broker.writeStaticTraceAndEnd(res, run.tool_trace_json);
    } catch (err) {
      next(err);
    }
  });

  router.get('/runs/:id/replay', requireWs, async (req, res, next) => {
    try {
      const runId = String(req.params.id ?? '');
      const run = await deps.getRunById(req.workspaceId!, runId);
      if (!run) {
        throw new AppError(404, 'NOT_FOUND', 'Eksekusi agen tidak ditemukan.');
      }

      res.status(200).json({ run });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
