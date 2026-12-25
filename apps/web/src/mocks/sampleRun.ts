import {
  DynamicRubricSchema,
  PartnerAuditSchema,
  SseAgentEventSchema,
  type DynamicRubric,
  type PartnerAudit,
  type SseAgentEvent,
} from '@temuinrekan/shared';

export const SAMPLE_VALID_RUBRIC: DynamicRubric = DynamicRubricSchema.parse({
  is_valid_b2b_request: true,
  rejection_reason: null,
  search_query: 'pabrik obat distributor PBF farmasi',
  target_city: 'Lampung',
  hard_filters: [
    {
      field: 'business_status',
      expected: 'OPERATIONAL',
      reason: 'Mitra pemasok wajib berstatus aktif beroperasi.',
    },
    {
      field: 'has_contact',
      expected: 'true',
      reason: 'Harus memiliki nomor telepon kantor atau situs resmi.',
    },
    {
      field: 'min_rating',
      expected: '4.0',
      reason: 'Reputasi Google minimal bintang 4.0.',
    },
  ],
  weighted_criteria: [
    {
      id: 'c1',
      name: 'Kesesuaian Pabrik / PBF Resmi',
      type: 'SEMANTIC_LLM',
      description: 'Merupakan pabrik farmasi atau Pedagang Besar Farmasi, bukan apotek eceran.',
      weight: 35,
    },
    {
      id: 'c2',
      name: 'Reputasi & Ulasan Mitra',
      type: 'NUMERIC_RULE',
      description: 'Skor rating dan volume ulasan positif di direktori bisnis.',
      weight: 25,
    },
    {
      id: 'c3',
      name: 'Kelengkapan Kontak B2B',
      type: 'NUMERIC_RULE',
      description: 'Ketersediaan nomor telepon kantor dan situs web perusahaan.',
      weight: 25,
    },
    {
      id: 'c4',
      name: 'Kedekatan Wilayah Lampung',
      type: 'SEMANTIC_LLM',
      description: 'Berlokasi di Bandar Lampung atau area distribusi Lampung.',
      weight: 15,
    },
  ],
  subtasks: [
    'Validasi konteks B2B dan susun rubrik kualifikasi 100 poin',
    'Kueri Google Places / Direktori Bisnis untuk PBF di Lampung',
    'Jalankan audit kelayakan berbasis bukti (evidence grounding)',
    'Siapkan dokumen kerja sama untuk mitra lolos seleksi',
    'Antrekan draf penawaran ke Batch Human Approval Gate',
  ],
});

export const SAMPLE_INVALID_RUBRIC: DynamicRubric = DynamicRubricSchema.parse({
  is_valid_b2b_request: false,
  rejection_reason:
    'Permintaan ini bukan pencarian mitra atau kerja sama bisnis B2B. Masukkan target pemasok, distributor, atau calon klien usaha Anda.',
});

export const SAMPLE_PARTNER_AUDIT: PartnerAudit = PartnerAuditSchema.parse({
  passed_hard_filters: true,
  failed_filter_reason: null,
  criteria_scores: [
    {
      criterion_id: 'c1',
      criterion_name: 'Kesesuaian Pabrik / PBF Resmi',
      max_weight: 35,
      awarded_score: 33,
      evidence:
        'Kategori tercatat sebagai Pabrik Farmasi & PBF dengan ulasan mitra apotek menyebut pengiriman obat resep rutin.',
    },
    {
      criterion_id: 'c2',
      criterion_name: 'Reputasi & Ulasan Mitra',
      max_weight: 25,
      awarded_score: 22,
      evidence: 'Memiliki rating 4.7 dari 48 ulasan pelanggan dan mitra B2B aktif.',
    },
    {
      criterion_id: 'c3',
      criterion_name: 'Kelengkapan Kontak B2B',
      max_weight: 25,
      awarded_score: 23,
      evidence: 'Tersedia telepon kantor 0721-555123 dan situs resmi https://farmanusantara.co.id.',
    },
    {
      criterion_id: 'c4',
      criterion_name: 'Kedekatan Wilayah Lampung',
      max_weight: 15,
      awarded_score: 15,
      evidence: 'Alamat operasional berada di Jl. Soekarno Hatta Km 7, Bandar Lampung.',
    },
  ],
  executive_summary:
    'PT Farma Nusantara Lampung merupakan distributor PBF resmi yang beroperasi aktif dengan reputasi 4.7 dan kelengkapan kontak kantor penuh.',
  recommended_angle:
    'Ajukan kerja sama kontrak suplai obat generik dan vitamin rutin bulanan untuk Apotek Sehat Lampung.',
});

export const SAMPLE_SSE_EVENTS: readonly SseAgentEvent[] = [
  SseAgentEventSchema.parse({
    type: 'RUBRIC_CREATED',
    timestamp: '2026-12-20T14:02:01.000Z',
    agent: 'Mini CEO Orchestrator',
    tool: 'plan_subtasks',
    status: 'done',
    payload: {
      rubric: SAMPLE_VALID_RUBRIC,
      totalWeight: 100,
    },
  }),
  SseAgentEventSchema.parse({
    type: 'TOOL_CALL',
    timestamp: '2026-12-20T14:02:04.000Z',
    agent: 'Prospect & Auditor Agent',
    tool: 'search_business_directory',
    status: 'done',
    payload: {
      found: 5,
      dataSource: 'SIMULATED_FALLBACK',
      searchQuery: 'pabrik obat distributor PBF farmasi',
      city: 'Lampung',
    },
  }),
  SseAgentEventSchema.parse({
    type: 'LEAD_AUDITED',
    timestamp: '2026-12-20T14:02:13.000Z',
    agent: 'Prospect & Auditor Agent',
    tool: 'evaluate_partner_rubric',
    status: 'done',
    payload: {
      companyName: 'PT Farma Nusantara Lampung',
      score: 93,
      qualified: true,
      status: 'QUALIFIED',
    },
  }),
  SseAgentEventSchema.parse({
    type: 'DOC_READY',
    timestamp: '2026-12-20T14:02:19.000Z',
    agent: 'Document & Proposal Agent',
    tool: 'prepare_cooperation_doc',
    status: 'done',
    payload: {
      companyName: 'PT Farma Nusantara Lampung',
      docMode: 'FILLED_DOCX',
    },
  }),
  SseAgentEventSchema.parse({
    type: 'DRAFT_STAGED',
    timestamp: '2026-12-20T14:02:24.000Z',
    agent: 'Outreach & Reviser Agent',
    tool: 'stage_outreach_draft',
    status: 'done',
    payload: {
      companyName: 'PT Farma Nusantara Lampung',
      channel: 'WHATSAPP',
      approvalStatus: 'PENDING_APPROVAL',
    },
  }),
  SseAgentEventSchema.parse({
    type: 'COMPLETE',
    timestamp: '2026-12-20T14:02:25.000Z',
    status: 'done',
    payload: {
      status: 'COMPLETED',
      qualifiedCount: 3,
      disqualifiedCount: 2,
      failedCount: 0,
      estimatedCostIdr: 185.5,
      durationMs: 24000,
    },
  }),
];
