import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  AgentRunReplayResponseSchema,
  RunAgentAcceptedResponseSchema,
  type AgentRunReplayResponse,
  type AgentRunSummary,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { createApp } from '../app.js';
import { SseBroker } from '../lib/sseBroker.js';
import { createAgentRateLimitMiddleware } from '../middleware/rateLimit.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { createAgentsRouter } from './agents.js';

function makeWorkspace(id: string): WorkspaceRecord {
  return {
    id,
    user_id: null,
    business_name: `Bisnis ${id}`,
    business_type: 'Apotek',
    owner_name: 'Tester',
    contact_info: '0812-0000',
    test_email: null,
    byok_enabled: false,
    byok_provider: null,
    byok_api_key_encrypted: null,
    byok_reasoning_model: null,
    byok_fast_model: null,
    is_demo: true,
  };
}

async function withAgentsServer(
  runFn: (baseUrl: string, broker: SseBroker) => Promise<void>,
) {
  const wsA = makeWorkspace('ws_a');
  const wsB = makeWorkspace('ws_b');
  const workspaces = new Map<string, WorkspaceRecord>([
    ['ws_a', wsA],
    ['ws_b', wsB],
  ]);

  const broker = new SseBroker({ retentionMs: 5000 });
  const runs = new Map<string, AgentRunReplayResponse['run']>();

  const seededRunId = '11111111-1111-4111-8111-111111111111';
  runs.set(seededRunId, {
    id: seededRunId,
    workspace_id: 'ws_a',
    goal_prompt: 'Cari pabrik obat Lampung',
    dynamic_rubric_json: {
      is_valid_b2b_request: true,
      rejection_reason: null,
      search_query: 'pabrik obat',
      target_city: 'Lampung',
      hard_filters: [{ field: 'business_status', expected: 'OPERATIONAL', reason: 'Aktif' }],
      weighted_criteria: [
        { id: 'c1', name: 'PBF', type: 'SEMANTIC_LLM', description: 'PBF', weight: 40 },
        { id: 'c2', name: 'Rating', type: 'NUMERIC_RULE', description: 'Rating', weight: 30 },
        { id: 'c3', name: 'Kontak', type: 'NUMERIC_RULE', description: 'Kontak', weight: 30 },
      ],
      subtasks: ['Rubrik', 'Search', 'Audit'],
    },
    score_threshold: 65,
    doc_mode: 'FILLED_DOCX',
    subtasks_json: ['Rubrik', 'Search', 'Audit'],
    tool_trace_json: [
      {
        type: 'RUBRIC_CREATED',
        timestamp: '2026-12-20T10:00:01Z',
        agent: 'Mini CEO Orchestrator',
        tool: 'plan_subtasks',
        status: 'done',
        payload: { totalWeight: 100 },
      },
      {
        type: 'COMPLETE',
        timestamp: '2026-12-20T10:00:10Z',
        status: 'done',
        payload: { status: 'COMPLETED', qualifiedCount: 2 },
      },
    ],
    token_usage_json: { promptTokens: 500, completionTokens: 200 },
    estimated_cost_idr: 42.5,
    model_source: 'SYSTEM',
    model_used: 'deepseek-reasoner',
    data_source: 'SIMULATED_FALLBACK',
    duration_ms: 9200,
    status: 'COMPLETED',
    created_at: '2026-12-20T10:00:00Z',
  });

  const router = createAgentsRouter({
    lookupWorkspace: async (id) => workspaces.get(id) ?? null,
    rateLimitMiddleware: createAgentRateLimitMiddleware({
      maxRunsPerWindow: 20,
      getDailySystemCostIdr: async () => 0,
    }),
    broker,
    createRunRecord: async (input) => {
      runs.set(input.runId, {
        id: input.runId,
        workspace_id: input.workspace.id,
        goal_prompt: input.goalPrompt,
        dynamic_rubric_json: null,
        score_threshold: input.scoreThreshold,
        doc_mode: input.docMode,
        subtasks_json: [],
        tool_trace_json: [],
        token_usage_json: {},
        estimated_cost_idr: 0,
        model_source: 'SYSTEM',
        model_used: 'deepseek-reasoner',
        data_source: 'SIMULATED_FALLBACK',
        duration_ms: null,
        status: 'RUNNING',
        created_at: new Date().toISOString(),
      });
    },
    listRuns: async (workspaceId) =>
      Array.from(runs.values())
        .filter((run) => run.workspace_id === workspaceId)
        .map(
          (run): AgentRunSummary => ({
            id: run.id,
            workspace_id: run.workspace_id,
            goal_prompt: run.goal_prompt,
            score_threshold: run.score_threshold,
            doc_mode: run.doc_mode,
            model_source: run.model_source,
            model_used: run.model_used,
            data_source: run.data_source,
            estimated_cost_idr: run.estimated_cost_idr,
            duration_ms: run.duration_ms,
            status: run.status,
            created_at: run.created_at,
          }),
        ),
    getRunById: async (workspaceId, runId) => {
      const found = runs.get(runId);
      if (!found || found.workspace_id !== workspaceId) return null;
      return found;
    },
    runPipeline: async (params, emit) => {
      await new Promise((r) => setTimeout(r, 20));
      const completeEvent: SseAgentEvent = {
        type: 'COMPLETE',
        timestamp: new Date().toISOString(),
        status: 'done',
        payload: { status: 'COMPLETED', qualifiedCount: 1 },
      };
      emit(completeEvent);

      const stored = runs.get(params.runId);
      if (stored) {
        stored.status = 'COMPLETED';
        stored.tool_trace_json = [completeEvent];
      }
    },
  });

  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    disableDefaultRoutes: true,
    mountRoutes: (expressApp) => {
      expressApp.use('/api/agents', router);
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const { port } = server.address() as AddressInfo;
    await runFn(`http://127.0.0.1:${port}`, broker);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('POST /api/agents/run returns 202 and streams SSE with ?workspaceId= query param', async () => {
  await withAgentsServer(async (baseUrl, broker) => {
    const runRes = await fetch(`${baseUrl}/api/agents/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-Id': 'ws_a',
      },
      body: JSON.stringify({
        goalPrompt: 'Cari pabrik obat aktif di Lampung',
        scoreThreshold: 65,
        docMode: 'FILLED_DOCX',
        useDefaultTemplate: true,
        channel: 'WHATSAPP',
      }),
    });

    assert.equal(runRes.status, 202);
    const runJson = RunAgentAcceptedResponseSchema.parse(await runRes.json());
    assert.equal(runJson.status, 'RUNNING');

    const streamRes = await fetch(
      `${baseUrl}/api/agents/runs/${runJson.runId}/stream?workspaceId=ws_a`,
    );
    assert.equal(streamRes.status, 200);
    assert.equal(streamRes.headers.get('x-accel-buffering'), 'no');
    const streamBody = await streamRes.text();
    assert.equal(streamBody.includes('"type":"COMPLETE"'), true);

    broker.clear(runJson.runId);
  });
});

test('POST /api/agents/run validates uploadedDocId or useDefaultTemplate for PDF/DOCX modes', async () => {
  await withAgentsServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/agents/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-Id': 'ws_a',
      },
      body: JSON.stringify({
        goalPrompt: 'Cari pabrik obat aktif di Lampung',
        scoreThreshold: 65,
        docMode: 'FILLED_DOCX',
        useDefaultTemplate: false,
        channel: 'WHATSAPP',
      }),
    });

    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('GET /api/agents/runs and /replay enforce workspace isolation (FR-05)', async () => {
  await withAgentsServer(async (baseUrl) => {
    const seededRunId = '11111111-1111-4111-8111-111111111111';

    const listA = await fetch(`${baseUrl}/api/agents/runs`, {
      headers: { 'X-Workspace-Id': 'ws_a' },
    });
    assert.equal(listA.status, 200);
    const runsA = (await listA.json()) as AgentRunSummary[];
    assert.equal(runsA.length, 1);

    const listB = await fetch(`${baseUrl}/api/agents/runs`, {
      headers: { 'X-Workspace-Id': 'ws_b' },
    });
    assert.equal(listB.status, 200);
    const runsB = (await listB.json()) as AgentRunSummary[];
    assert.equal(runsB.length, 0);

    const replayA = await fetch(`${baseUrl}/api/agents/runs/${seededRunId}/replay`, {
      headers: { 'X-Workspace-Id': 'ws_a' },
    });
    assert.equal(replayA.status, 200);
    const parsedReplay = AgentRunReplayResponseSchema.parse(await replayA.json());
    assert.equal(parsedReplay.run.tool_trace_json.length, 2);

    const replayB = await fetch(`${baseUrl}/api/agents/runs/${seededRunId}/replay`, {
      headers: { 'X-Workspace-Id': 'ws_b' },
    });
    assert.equal(replayB.status, 404);
  });
});
