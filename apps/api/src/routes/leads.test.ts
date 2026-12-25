import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  CustomLeadAcceptedResponseSchema,
  LeadDetailResponseSchema,
  type LeadDetailResponse,
  type LeadListItem,
} from '@temuinrekan/shared';
import { createApp } from '../app.js';
import { SseBroker } from '../lib/sseBroker.js';
import { createAgentRateLimitMiddleware } from '../middleware/rateLimit.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { createLeadsRouter, filterLeadList } from './leads.js';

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

const LEAD_1: LeadListItem = {
  id: '22222222-2222-4222-8222-222222222222',
  workspace_id: 'ws_a',
  last_run_id: '11111111-1111-4111-8111-111111111111',
  place_id: 'sim_pbf_01',
  company_name: 'PT Farma Nusantara Lampung',
  category: 'Pabrik Farmasi & PBF',
  city: 'Bandar Lampung',
  address: 'Jl. Soekarno Hatta Km 7, Bandar Lampung',
  contact_info_json: { phone: '0721-555123', website: 'https://farmanusantara.co.id' },
  raw_place_data_json: { businessStatus: 'OPERATIONAL', rating: 4.7, userRatingCount: 48 },
  data_source: 'SIMULATED_FALLBACK',
  qualification_score: 88,
  rubric_evaluation_json: { score_threshold: 65, passed_hard_filters: true },
  status: 'DOC_READY',
  is_custom: false,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:01:00Z',
  latestProposal: {
    id: 'prop-1',
    doc_mode: 'FILLED_DOCX',
    file_url: '/templates/template_kerjasama_apotek.docx',
    file_mime_type:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    created_at: '2026-12-20T10:01:00Z',
  },
  score_threshold: 65,
};

const LEAD_2: LeadListItem = {
  ...LEAD_1,
  id: '33333333-3333-4333-8333-333333333333',
  company_name: 'Apotek Eceran Maju Jaya',
  category: 'Apotek Eceran',
  qualification_score: 32,
  status: 'DISQUALIFIED',
  latestProposal: null,
};

async function withLeadsServer(
  runFn: (baseUrl: string, broker: SseBroker) => Promise<void>,
) {
  const workspaces = new Map<string, WorkspaceRecord>([
    ['ws_a', makeWorkspace('ws_a')],
    ['ws_b', makeWorkspace('ws_b')],
  ]);
  const broker = new SseBroker({ retentionMs: 5000 });
  const allLeads = [LEAD_1, LEAD_2];

  const router = createLeadsRouter({
    lookupWorkspace: async (id) => workspaces.get(id) ?? null,
    rateLimitMiddleware: createAgentRateLimitMiddleware({
      maxRunsPerWindow: 20,
      getDailySystemCostIdr: async () => 0,
    }),
    broker,
    listLeads: async (workspaceId, query) =>
      filterLeadList(
        allLeads.filter((item) => item.workspace_id === workspaceId),
        query,
      ),
    getLeadDetail: async (workspaceId, leadId): Promise<LeadDetailResponse | null> => {
      const found = allLeads.find(
        (item) => item.workspace_id === workspaceId && item.id === leadId,
      );
      if (!found) return null;
      const { latestProposal, ...leadOnly } = found;
      return {
        lead: leadOnly,
        scoreThreshold: 65,
        proposals: latestProposal ? [latestProposal] : [],
        outreach_queue: [],
      };
    },
    createCustomLeadAndRun: async () => ({
      runId: '44444444-4444-4444-8444-444444444444',
      leadId: '55555555-5555-4555-8555-555555555555',
    }),
    runCustomPipeline: async (_params, emit) => {
      emit({
        type: 'COMPLETE',
        timestamp: new Date().toISOString(),
        status: 'done',
        payload: { status: 'COMPLETED', qualifiedCount: 1 },
      });
    },
  });

  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    disableDefaultRoutes: true,
    mountRoutes: (expressApp) => {
      expressApp.use('/api/leads', router);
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

test('GET /api/leads filters by status, minScore, dataSource, search, and isolates workspaces', async () => {
  await withLeadsServer(async (baseUrl) => {
    const allRes = await fetch(`${baseUrl}/api/leads`, {
      headers: { 'X-Workspace-Id': 'ws_a' },
    });
    assert.equal(allRes.status, 200);
    const allItems = (await allRes.json()) as LeadListItem[];
    assert.equal(allItems.length, 2);

    const filteredRes = await fetch(
      `${baseUrl}/api/leads?status=DOC_READY&minScore=70&search=farma`,
      { headers: { 'X-Workspace-Id': 'ws_a' } },
    );
    assert.equal(filteredRes.status, 200);
    const filteredItems = (await filteredRes.json()) as LeadListItem[];
    assert.equal(filteredItems.length, 1);
    assert.equal(filteredItems[0]?.company_name, 'PT Farma Nusantara Lampung');

    const isolatedRes = await fetch(`${baseUrl}/api/leads`, {
      headers: { 'X-Workspace-Id': 'ws_b' },
    });
    assert.equal(isolatedRes.status, 200);
    const isolatedItems = (await isolatedRes.json()) as LeadListItem[];
    assert.equal(isolatedItems.length, 0);
  });
});

test('GET /api/leads/:id returns detail for owner workspace and 404 for another workspace', async () => {
  await withLeadsServer(async (baseUrl) => {
    const okRes = await fetch(`${baseUrl}/api/leads/${LEAD_1.id}`, {
      headers: { 'X-Workspace-Id': 'ws_a' },
    });
    assert.equal(okRes.status, 200);
    const detail = LeadDetailResponseSchema.parse(await okRes.json());
    assert.equal(detail.lead.company_name, 'PT Farma Nusantara Lampung');
    assert.equal(detail.proposals.length, 1);

    const crossRes = await fetch(`${baseUrl}/api/leads/${LEAD_1.id}`, {
      headers: { 'X-Workspace-Id': 'ws_b' },
    });
    assert.equal(crossRes.status, 404);
  });
});

test('POST /api/leads/custom returns 202 Accepted with runId and leadId', async () => {
  await withLeadsServer(async (baseUrl, broker) => {
    const res = await fetch(`${baseUrl}/api/leads/custom`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-Id': 'ws_a',
      },
      body: JSON.stringify({
        company_name: 'PT Farma Kustom Lampung',
        category: 'Pabrik Farmasi',
        city: 'Bandar Lampung',
        rating: 4.7,
        reviews_count: 20,
        phone: '0721-998877',
        website: 'https://farma-kustom.id',
        goalPrompt: 'Cari pabrik obat Lampung',
        docMode: 'AI_PDF',
        scoreThreshold: 65,
        channel: 'WHATSAPP',
      }),
    });

    assert.equal(res.status, 202);
    const parsed = CustomLeadAcceptedResponseSchema.parse(await res.json());
    assert.equal(parsed.runId, '44444444-4444-4444-8444-444444444444');
    assert.equal(parsed.leadId, '55555555-5555-4555-8555-555555555555');

    await new Promise((r) => setTimeout(r, 20));
    broker.clear(parsed.runId);
  });
});
