import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  PartnerAudit,
  SseAgentEvent,
  ValidDynamicRubric,
} from '@temuinrekan/shared';
import type { NormalizedPlace } from '../lib/placesClient.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import {
  runAgentPipeline,
  runCustomLeadPipeline,
  type LeadRecord,
  type OutreachRecord,
  type PipelineStore,
  type ProposalRecord,
} from './pipeline.js';

const MOCK_WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_pipeline',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890',
  test_email: null,
  byok_enabled: false,
  byok_provider: null,
  byok_api_key_encrypted: null,
  byok_reasoning_model: null,
  byok_fast_model: null,
  is_demo: true,
};

const VALID_RUBRIC: ValidDynamicRubric = {
  is_valid_b2b_request: true,
  rejection_reason: null,
  search_query: 'pabrik obat PBF Lampung',
  target_city: 'Lampung',
  hard_filters: [
    { field: 'business_status', expected: 'OPERATIONAL', reason: 'Wajib aktif' },
  ],
  weighted_criteria: [
    { id: 'c1', name: 'Pabrik / PBF', type: 'SEMANTIC_LLM', description: 'Bukan eceran', weight: 40 },
    { id: 'c2', name: 'Reputasi', type: 'NUMERIC_RULE', description: 'Rating', weight: 30 },
    { id: 'c3', name: 'Kontak', type: 'NUMERIC_RULE', description: 'Telepon/website', weight: 30 },
  ],
  subtasks: ['Susun rubrik', 'Cari direktori', 'Audit mitra'],
};

function makePlace(index: number): NormalizedPlace {
  return {
    placeId: `place_${index}`,
    companyName: `PT Mitra Farmasi ${index}`,
    category: 'Pabrik Farmasi & PBF',
    city: 'Bandar Lampung',
    address: `Jl. Lampung No. ${index}`,
    businessStatus: 'OPERATIONAL',
    rating: 4.6,
    userRatingCount: 30 + index,
    phone: `0721-55000${index}`,
    website: `https://mitra${index}.co.id`,
    types: ['pharmaceutical_company'],
    reviews: [{ text: 'Distributor resmi dan terpercaya.', rating: 5, author: 'Apotek' }],
    rawPlaceData: { businessStatus: 'OPERATIONAL', rating: 4.6 },
  };
}

function makeMemoryStore(): PipelineStore & {
  runs: Map<string, Record<string, unknown>>;
  leads: Map<string, LeadRecord>;
  proposals: ProposalRecord[];
  outreach: OutreachRecord[];
} {
  const runs = new Map<string, Record<string, unknown>>();
  const leads = new Map<string, LeadRecord>();
  const proposals: ProposalRecord[] = [];
  const outreach: OutreachRecord[] = [];
  let seq = 1;

  return {
    runs,
    leads,
    proposals,
    outreach,
    async updateRun(runId, patch) {
      const prev = runs.get(runId) ?? {};
      runs.set(runId, { ...prev, ...patch });
    },
    async upsertLead(payload) {
      const key = `${payload.workspace_id}:${payload.company_name}:${payload.city}`;
      const existing = leads.get(key);
      const record: LeadRecord = {
        ...payload,
        id: payload.id ?? existing?.id ?? `lead_${seq++}`,
      };
      leads.set(key, record);
      return record;
    },
    async updateLeadStatus(leadId, workspaceId, status) {
      for (const [key, lead] of leads.entries()) {
        if (lead.id === leadId && lead.workspace_id === workspaceId) {
          leads.set(key, { ...lead, status });
        }
      }
    },
    async getUploadedDocSummary() {
      return null;
    },
    async insertProposal(payload) {
      const record: ProposalRecord = {
        ...payload,
        id: `prop_${seq++}`,
      };
      proposals.push(record);
      return record;
    },
    async insertOutreach(payload) {
      const record: OutreachRecord = {
        ...payload,
        id: `out_${seq++}`,
        rejection_note: null,
        approved_by: null,
        sent_at: null,
        sandbox_payload_json: null,
      };
      outreach.push(record);
      return record;
    },
  };
}

function makeAudit(score: number): PartnerAudit {
  return {
    passed_hard_filters: true,
    failed_filter_reason: null,
    criteria_scores: [
      {
        criterion_id: 'c1',
        criterion_name: 'Pabrik / PBF',
        max_weight: 40,
        awarded_score: Math.min(40, score),
        evidence: 'Kategori tercatat Pabrik Farmasi & PBF di Bandar Lampung.',
      },
    ],
    executive_summary: 'Mitra farmasi aktif dengan kelengkapan izin dan kontak kantor.',
    recommended_angle: 'Tawarkan kerja sama suplai rutin bulanan.',
  };
}

test('runAgentPipeline processes up to 5 candidates with max concurrency 3 and stages PENDING_APPROVAL', async () => {
  const store = makeMemoryStore();
  const events: SseAgentEvent[] = [];
  let inFlight = 0;
  let peakInFlight = 0;

  const result = await runAgentPipeline(
    {
      runId: 'run-happy-5',
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Cari pabrik obat Lampung',
      scoreThreshold: 65,
      docMode: 'FILLED_DOCX',
      useDefaultTemplate: true,
      channel: 'WHATSAPP',
    },
    (event) => events.push(event),
    {
      store,
      runOrchestratorFn: async () => ({
        rubric: VALID_RUBRIC,
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 400, completionTokens: 150, estimatedCostIdr: 30 },
      }),
      searchDirectoryFn: async () => ({
        places: [1, 2, 3, 4, 5, 6].map(makePlace), // 6 provided, must cap at MAX_CANDIDATES_PER_RUN=5
        dataSource: 'SIMULATED_FALLBACK',
        cacheHit: false,
        queryHash: 'hash1',
        normalizedQuery: 'pabrik obat lampung',
      }),
      runAuditorFn: async (input) => {
        inFlight += 1;
        peakInFlight = Math.max(peakInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 15));
        inFlight -= 1;

        const isLast = input.place.placeId === 'place_5';
        return {
          audit: makeAudit(isLast ? 30 : 85),
          totalScore: isLast ? 30 : 85,
          tier0: { passed: true, failedReason: null, checks: [] },
          modelSource: 'SYSTEM',
          modelUsed: 'deepseek-reasoner',
          usage: { promptTokens: 200, completionTokens: 100, estimatedCostIdr: 15 },
        };
      },
    },
  );

  assert.equal(result.status, 'COMPLETED');
  assert.equal(result.qualifiedCount, 4);
  assert.equal(result.disqualifiedCount, 1);
  assert.equal(result.failedCount, 0);
  assert.ok(peakInFlight <= 3, `Expected concurrency <= 3, got ${peakInFlight}`);
  assert.equal(store.leads.size, 5);
  assert.equal(store.proposals.length, 4);
  assert.equal(store.outreach.length, 4);
  assert.equal(
    store.outreach.every((row) => row.approval_status === 'PENDING_APPROVAL'),
    true,
  );
  assert.equal(events.some((e) => e.type === 'RUBRIC_CREATED'), true);
  assert.equal(events[events.length - 1]?.type, 'COMPLETE');
});

test('runAgentPipeline marks PARTIAL_SUCCESS when 1 candidate throws while others finish', async () => {
  const store = makeMemoryStore();
  const events: SseAgentEvent[] = [];

  const result = await runAgentPipeline(
    {
      runId: 'run-partial-1',
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Cari pabrik obat Lampung',
      scoreThreshold: 65,
      docMode: 'UPLOADED_PDF',
      useDefaultTemplate: true,
      channel: 'EMAIL',
    },
    (event) => events.push(event),
    {
      store,
      runOrchestratorFn: async () => ({
        rubric: VALID_RUBRIC,
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 300, completionTokens: 100, estimatedCostIdr: 20 },
      }),
      searchDirectoryFn: async () => ({
        places: [1, 2, 3].map(makePlace),
        dataSource: 'SIMULATED_FALLBACK',
        cacheHit: false,
        queryHash: 'hash2',
        normalizedQuery: 'pabrik obat lampung',
      }),
      runAuditorFn: async (input) => {
        if (input.place.placeId === 'place_2') {
          throw new Error('Simulated timeout on candidate 2');
        }
        return {
          audit: makeAudit(82),
          totalScore: 82,
          tier0: { passed: true, failedReason: null, checks: [] },
          modelSource: 'SYSTEM',
          modelUsed: 'deepseek-reasoner',
          usage: { promptTokens: 100, completionTokens: 50, estimatedCostIdr: 10 },
        };
      },
    },
  );

  assert.equal(result.status, 'PARTIAL_SUCCESS');
  assert.equal(result.qualifiedCount, 2);
  assert.equal(result.failedCount, 1);

  const failedLead = Array.from(store.leads.values()).find((l) => l.status === 'FAILED');
  assert.ok(failedLead);
  assert.equal(store.outreach.length, 2);
});

test('runAgentPipeline handles 0 search results, all disqualified, and non-B2B prompt gracefully', async () => {
  const zeroStore = makeMemoryStore();
  const zeroEvents: SseAgentEvent[] = [];
  const zeroResult = await runAgentPipeline(
    {
      runId: 'run-zero',
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Cari pabrik pesawat luar angkasa di Sabang',
      scoreThreshold: 65,
      docMode: 'AI_PDF',
      channel: 'WHATSAPP',
    },
    (event) => zeroEvents.push(event),
    {
      store: zeroStore,
      runOrchestratorFn: async () => ({
        rubric: VALID_RUBRIC,
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 200, completionTokens: 80, estimatedCostIdr: 12 },
      }),
      searchDirectoryFn: async () => ({
        places: [],
        dataSource: 'GOOGLE_PLACES',
        cacheHit: false,
        queryHash: 'zero',
        normalizedQuery: 'zero',
      }),
    },
  );
  assert.equal(zeroResult.status, 'COMPLETED');
  assert.equal(zeroEvents[zeroEvents.length - 1]?.payload.emptyReason, 'ZERO_RESULTS');

  const disqStore = makeMemoryStore();
  const disqEvents: SseAgentEvent[] = [];
  const disqResult = await runAgentPipeline(
    {
      runId: 'run-all-disq',
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Cari pabrik obat Lampung',
      scoreThreshold: 90,
      docMode: 'AI_PDF',
      channel: 'WHATSAPP',
    },
    (event) => disqEvents.push(event),
    {
      store: disqStore,
      runOrchestratorFn: async () => ({
        rubric: VALID_RUBRIC,
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 200, completionTokens: 80, estimatedCostIdr: 12 },
      }),
      searchDirectoryFn: async () => ({
        places: [1, 2].map(makePlace),
        dataSource: 'SIMULATED_FALLBACK',
        cacheHit: false,
        queryHash: 'disq',
        normalizedQuery: 'disq',
      }),
      runAuditorFn: async () => ({
        audit: makeAudit(55),
        totalScore: 55,
        tier0: { passed: true, failedReason: null, checks: [] },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 100, completionTokens: 40, estimatedCostIdr: 8 },
      }),
    },
  );
  assert.equal(disqResult.status, 'COMPLETED');
  assert.equal(disqResult.qualifiedCount, 0);
  assert.equal(disqResult.disqualifiedCount, 2);
  assert.equal(disqEvents[disqEvents.length - 1]?.payload.emptyReason, 'ALL_DISQUALIFIED');

  const nonB2bStore = makeMemoryStore();
  const nonB2bEvents: SseAgentEvent[] = [];
  const nonB2bResult = await runAgentPipeline(
    {
      runId: 'run-non-b2b',
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Tolong kasih resep rendang padang',
      scoreThreshold: 65,
      docMode: 'AI_PDF',
      channel: 'WHATSAPP',
    },
    (event) => nonB2bEvents.push(event),
    {
      store: nonB2bStore,
      runOrchestratorFn: async () => ({
        rubric: {
          is_valid_b2b_request: false,
          rejection_reason: 'Permintaan di luar konteks pencarian mitra B2B.',
        },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 150, completionTokens: 30, estimatedCostIdr: 6 },
      }),
    },
  );
  assert.equal(nonB2bResult.status, 'FAILED');
  assert.equal(nonB2bEvents[0]?.type, 'ERROR');
  assert.equal(nonB2bEvents[0]?.payload.code, 'NON_B2B_REQUEST');
});

test('runCustomLeadPipeline evaluates custom business input with CUSTOM_INPUT data source', async () => {
  const store = makeMemoryStore();
  const events: SseAgentEvent[] = [];

  const result = await runCustomLeadPipeline(
    {
      runId: 'run-custom-1',
      leadId: 'lead-custom-1',
      workspace: MOCK_WORKSPACE,
      customLead: {
        company_name: 'PT Farma Kustom Test',
        category: 'Pabrik Farmasi',
        city: 'Bandar Lampung',
        rating: 4.8,
        reviews_count: 25,
        phone: '0721-998877',
        website: 'https://farmakustom.id',
        notes: 'Pabrik obat aktif di Lampung',
        goalPrompt: 'Cari pabrik obat Lampung',
        docMode: 'AI_PDF',
        scoreThreshold: 65,
        channel: 'EMAIL',
        useDefaultTemplate: true,
      },
    },
    (event) => events.push(event),
    {
      store,
      runOrchestratorFn: async () => ({
        rubric: VALID_RUBRIC,
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 200, completionTokens: 80, estimatedCostIdr: 12 },
      }),
      runAuditorFn: async () => ({
        audit: makeAudit(89),
        totalScore: 89,
        tier0: { passed: true, failedReason: null, checks: [] },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        usage: { promptTokens: 120, completionTokens: 50, estimatedCostIdr: 10 },
      }),
    },
  );

  assert.equal(result.status, 'COMPLETED');
  assert.equal(result.dataSource, 'CUSTOM_INPUT');
  assert.equal(result.qualifiedCount, 1);
  const storedLead = Array.from(store.leads.values())[0];
  assert.equal(storedLead?.is_custom, true);
  assert.equal(storedLead?.data_source, 'CUSTOM_INPUT');
  assert.equal(storedLead?.status, 'DOC_READY');
  assert.equal(store.outreach[0]?.channel, 'EMAIL');
  assert.equal(store.outreach[0]?.approval_status, 'PENDING_APPROVAL');
});
