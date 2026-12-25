import { randomUUID } from 'node:crypto';
import {
  CustomLeadRequestSchema,
  DEFAULT_SCORE_THRESHOLD,
  LeadListQuerySchema,
  SYSTEM_DEFAULT_MODELS,
  type CustomLeadRequest,
  type LeadDetailResponse,
  type LeadListItem,
  type LeadListQuery,
  type LeadOutreachSummary,
  type LeadProposalSummary,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { Router, type RequestHandler } from 'express';
import {
  runCustomLeadPipeline,
  type RunCustomLeadPipelineParams,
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

export interface LeadsRouteDeps {
  lookupWorkspace: WorkspaceLookupFn;
  rateLimitMiddleware: RequestHandler;
  broker: SseBroker;
  listLeads: (workspaceId: string, query: LeadListQuery) => Promise<LeadListItem[]>;
  getLeadDetail: (workspaceId: string, leadId: string) => Promise<LeadDetailResponse | null>;
  createCustomLeadAndRun: (
    workspace: WorkspaceRecord,
    payload: CustomLeadRequest,
  ) => Promise<{ runId: string; leadId: string }>;
  runCustomPipeline: (
    params: RunCustomLeadPipelineParams,
    emit: (event: SseAgentEvent) => void,
  ) => Promise<unknown>;
}

function extractScoreThreshold(rubricEvaluation: unknown): number {
  if (
    rubricEvaluation &&
    typeof rubricEvaluation === 'object' &&
    'score_threshold' in rubricEvaluation
  ) {
    const val = Number((rubricEvaluation as { score_threshold?: unknown }).score_threshold);
    if (Number.isInteger(val) && val >= 50 && val <= 90) {
      return val;
    }
  }
  return DEFAULT_SCORE_THRESHOLD;
}

function normalizeLeadBase(row: Record<string, unknown>) {
  const rubricEvaluation =
    row.rubric_evaluation_json && typeof row.rubric_evaluation_json === 'object'
      ? (row.rubric_evaluation_json as Record<string, unknown>)
      : {};

  return {
    id: String(row.id),
    workspace_id: String(row.workspace_id),
    last_run_id: row.last_run_id ? String(row.last_run_id) : null,
    place_id: row.place_id ? String(row.place_id) : null,
    company_name: String(row.company_name),
    category: String(row.category),
    city: String(row.city),
    address: row.address ? String(row.address) : null,
    contact_info_json:
      row.contact_info_json && typeof row.contact_info_json === 'object'
        ? (row.contact_info_json as Record<string, unknown>)
        : {},
    raw_place_data_json:
      row.raw_place_data_json && typeof row.raw_place_data_json === 'object'
        ? (row.raw_place_data_json as Record<string, unknown>)
        : {},
    data_source: row.data_source as LeadListItem['data_source'],
    qualification_score: Number(row.qualification_score ?? 0),
    rubric_evaluation_json: rubricEvaluation,
    status: row.status as LeadListItem['status'],
    is_custom: Boolean(row.is_custom),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
    score_threshold: extractScoreThreshold(rubricEvaluation),
  };
}

function normalizeProposal(row: Record<string, unknown>): LeadProposalSummary {
  return {
    id: String(row.id),
    doc_mode: row.doc_mode as LeadProposalSummary['doc_mode'],
    file_url: String(row.file_url),
    file_mime_type: String(row.file_mime_type ?? 'application/pdf'),
    created_at: String(row.created_at ?? new Date().toISOString()),
    template_variables_json:
      row.template_variables_json && typeof row.template_variables_json === 'object'
        ? (row.template_variables_json as Record<string, unknown>)
        : null,
    structured_content_json:
      row.structured_content_json && typeof row.structured_content_json === 'object'
        ? (row.structured_content_json as Record<string, unknown>)
        : null,
  };
}

function normalizeOutreach(row: Record<string, unknown>): LeadOutreachSummary {
  return {
    id: String(row.id),
    proposal_id: String(row.proposal_id),
    channel: row.channel as LeadOutreachSummary['channel'],
    subject: typeof row.subject === 'string' ? row.subject : null,
    draft_message: String(row.draft_message),
    approval_status: row.approval_status as LeadOutreachSummary['approval_status'],
    revision_count: Number(row.revision_count ?? 0),
    rejection_note: typeof row.rejection_note === 'string' ? row.rejection_note : null,
    sent_at: typeof row.sent_at === 'string' ? row.sent_at : null,
    sandbox_payload_json:
      row.sandbox_payload_json && typeof row.sandbox_payload_json === 'object'
        ? (row.sandbox_payload_json as Record<string, unknown>)
        : null,
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

export function filterLeadList(
  items: LeadListItem[],
  query: LeadListQuery,
): LeadListItem[] {
  const search = query.search?.trim().toLowerCase() ?? '';
  return items.filter((item) => {
    if (query.status && item.status !== query.status) return false;
    if (query.minScore !== undefined && item.qualification_score < query.minScore) return false;
    if (query.maxScore !== undefined && item.qualification_score > query.maxScore) return false;
    if (query.dataSource && item.data_source !== query.dataSource) return false;
    if (search) {
      const haystack = `${item.company_name} ${item.city} ${item.category} ${item.address ?? ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

function createSupabaseLeadsDeps(): LeadsRouteDeps {
  return {
    lookupWorkspace: lookupWorkspaceInSupabase,
    rateLimitMiddleware: agentRateLimit,
    broker: sseBroker,
    async listLeads(workspaceId, query) {
      const supabase = requireSupabaseAdmin();
      let dbQuery = supabase
        .from('leads')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('updated_at', { ascending: false });

      if (query.status) {
        dbQuery = dbQuery.eq('status', query.status);
      }
      if (query.minScore !== undefined) {
        dbQuery = dbQuery.gte('qualification_score', query.minScore);
      }
      if (query.maxScore !== undefined) {
        dbQuery = dbQuery.lte('qualification_score', query.maxScore);
      }
      if (query.dataSource) {
        dbQuery = dbQuery.eq('data_source', query.dataSource);
      }

      const { data: leadsData, error: leadsError } = await dbQuery;
      if (leadsError) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat direktori mitra CRM.');
      }

      const baseLeads = (leadsData ?? []).map((row) =>
        normalizeLeadBase(row as Record<string, unknown>),
      );

      const { data: proposalsData, error: proposalsError } = await supabase
        .from('proposals')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (proposalsError) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat lampiran dokumen mitra.');
      }

      const latestProposalByLead = new Map<string, LeadProposalSummary>();
      for (const rawProp of proposalsData ?? []) {
        const row = rawProp as Record<string, unknown>;
        const leadId = String(row.lead_id);
        if (!latestProposalByLead.has(leadId)) {
          latestProposalByLead.set(leadId, normalizeProposal(row));
        }
      }

      const combined: LeadListItem[] = baseLeads.map((lead) => ({
        ...lead,
        latestProposal: latestProposalByLead.get(lead.id) ?? null,
      }));

      return filterLeadList(combined, query);
    },
    async getLeadDetail(workspaceId, leadId) {
      if (!UUID_REGEX.test(leadId)) {
        return null;
      }

      const supabase = requireSupabaseAdmin();
      const { data: leadRow, error: leadError } = await supabase
        .from('leads')
        .select('*')
        .eq('id', leadId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (leadError) {
        if (leadError.code === '22P02') return null;
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat detail mitra.');
      }
      if (!leadRow) return null;

      const lead = normalizeLeadBase(leadRow as Record<string, unknown>);

      const [proposalsRes, outreachRes, runRes] = await Promise.all([
        supabase
          .from('proposals')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('lead_id', leadId)
          .order('created_at', { ascending: false }),
        supabase
          .from('outreach_queue')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('lead_id', leadId)
          .order('created_at', { ascending: false }),
        lead.last_run_id
          ? supabase
              .from('agent_runs')
              .select('score_threshold')
              .eq('id', lead.last_run_id)
              .eq('workspace_id', workspaceId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (proposalsRes.error || outreachRes.error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat dokumen atau antrean outreach mitra.');
      }

      const scoreThreshold =
        runRes.data && typeof runRes.data.score_threshold === 'number'
          ? runRes.data.score_threshold
          : lead.score_threshold;

      return {
        lead,
        scoreThreshold,
        proposals: (proposalsRes.data ?? []).map((row) =>
          normalizeProposal(row as Record<string, unknown>),
        ),
        outreach_queue: (outreachRes.data ?? []).map((row) =>
          normalizeOutreach(row as Record<string, unknown>),
        ),
      };
    },
    async createCustomLeadAndRun(workspace, payload) {
      const supabase = requireSupabaseAdmin();
      const runId = randomUUID();
      const modelSource = workspace.byok_enabled ? 'BYOK' : 'SYSTEM';
      const modelUsed = workspace.byok_enabled
        ? workspace.byok_reasoning_model || 'byok-reasoning'
        : SYSTEM_DEFAULT_MODELS.reasoning;

      const { error: runError } = await supabase.from('agent_runs').insert({
        id: runId,
        workspace_id: workspace.id,
        goal_prompt: payload.goalPrompt,
        score_threshold: payload.scoreThreshold,
        doc_mode: payload.docMode,
        subtasks_json: [],
        tool_trace_json: [],
        token_usage_json: {},
        estimated_cost_idr: 0,
        model_source: modelSource,
        model_used: modelUsed,
        data_source: 'CUSTOM_INPUT',
        status: 'RUNNING',
      });

      if (runError) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat sesi audit bisnis kustom.');
      }

      const { data: leadRow, error: leadError } = await supabase
        .from('leads')
        .upsert(
          {
            workspace_id: workspace.id,
            last_run_id: runId,
            place_id: `custom_${Date.now()}`,
            company_name: payload.company_name,
            category: payload.category,
            city: payload.city,
            address: payload.address ?? payload.city,
            contact_info_json: {
              phone: payload.phone ?? null,
              website: payload.website ?? null,
            },
            raw_place_data_json: {
              businessStatus: 'OPERATIONAL',
              rating: payload.rating ?? 4.5,
              userRatingCount: payload.reviews_count ?? 12,
              notes: payload.notes ?? null,
              isCustom: true,
            },
            data_source: 'CUSTOM_INPUT',
            qualification_score: 0,
            rubric_evaluation_json: { score_threshold: payload.scoreThreshold },
            status: 'NEW',
            is_custom: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'workspace_id,company_name,city' },
        )
        .select('id')
        .single();

      if (leadError || !leadRow) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal menyimpan profil bisnis kustom.');
      }

      return {
        runId,
        leadId: String(leadRow.id),
      };
    },
    runCustomPipeline: (params, emit) => runCustomLeadPipeline(params, emit),
  };
}

export function createLeadsRouter(customDeps?: Partial<LeadsRouteDeps>): Router {
  const defaultDeps = createSupabaseLeadsDeps();
  const deps: LeadsRouteDeps = {
    ...defaultDeps,
    ...customDeps,
  };

  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });

  router.get('/', requireWs, async (req, res, next) => {
    try {
      const query = LeadListQuerySchema.parse(req.query);
      const leads = await deps.listLeads(req.workspaceId!, query);
      res.status(200).json(leads);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requireWs, async (req, res, next) => {
    try {
      const leadId = String(req.params.id ?? '');
      const detail = await deps.getLeadDetail(req.workspaceId!, leadId);
      if (!detail) {
        throw new AppError(404, 'NOT_FOUND', 'Mitra tidak ditemukan pada workspace ini.');
      }
      res.status(200).json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/custom', requireWs, deps.rateLimitMiddleware, async (req, res, next) => {
    try {
      const payload = CustomLeadRequestSchema.parse(req.body);
      const workspace = req.workspace!;
      const { runId, leadId } = await deps.createCustomLeadAndRun(workspace, payload);

      void deps
        .runCustomPipeline(
          {
            runId,
            leadId,
            workspace,
            customLead: payload,
          },
          (event) => {
            deps.broker.publish(runId, event);
          },
        )
        .catch((err) => {
          const message =
            err instanceof Error ? err.message : 'Kegagalan fatal saat memproses bisnis kustom.';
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

      res.status(202).json({ runId, leadId });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
