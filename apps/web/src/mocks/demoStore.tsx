import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type DocMode = 'UPLOADED_PDF' | 'FILLED_DOCX' | 'AI_PDF';
export type OutreachChannel = 'WHATSAPP' | 'EMAIL';
export type DataSource = 'GOOGLE_PLACES' | 'SIMULATED_FALLBACK' | 'CUSTOM_INPUT';
export type LeadStatus = 'NEW' | 'QUALIFIED' | 'DISQUALIFIED' | 'DOC_READY' | 'CONTACTED' | 'FAILED';
export type RunStatus = 'RUNNING' | 'COMPLETED' | 'PARTIAL_SUCCESS' | 'FAILED';
export type ApprovalStatus = 'PENDING_APPROVAL' | 'SENT' | 'REJECTED';

export interface RubricCriterion {
  id: string;
  name: string;
  weight: number;
  type: 'NUMERIC_RULE' | 'SEMANTIC_LLM';
}

export interface RubricEvaluationItem {
  criterion_id: string;
  criterion_name: string;
  max_weight: number;
  awarded_score: number;
  evidence: string;
}

export interface DynamicRubric {
  search_query: string;
  target_city: string;
  hard_filters: Array<{ field: string; expected: string }>;
  weighted_criteria: RubricCriterion[];
  subtasks: string[];
}

export interface TraceStep {
  id: string;
  timestamp: string;
  agent: 'Orchestrator' | 'Auditor' | 'Document' | 'Outreach';
  tool: string;
  status: 'done' | 'running' | 'warning';
  summary: string;
  payload: Record<string, unknown>;
}

export interface DemoRun {
  id: string;
  goal_prompt: string;
  doc_mode: DocMode;
  channel: OutreachChannel;
  score_threshold: number;
  status: RunStatus;
  data_source: DataSource;
  model_source: 'SYSTEM' | 'BYOK';
  model_used: string;
  duration_ms: number;
  estimated_cost_idr: number;
  created_at: string;
  rubric: DynamicRubric;
  trace: TraceStep[];
}

export interface DemoLead {
  id: string;
  last_run_id: string;
  company_name: string;
  category: string;
  city: string;
  address: string;
  rating: number | null;
  review_count: number;
  business_status: string;
  phone: string | null;
  website: string | null;
  data_source: DataSource;
  qualification_score: number;
  score_threshold: number;
  status: LeadStatus;
  is_custom?: boolean;
  passed_hard_filters: boolean;
  failed_filter_reason: string | null;
  executive_summary: string;
  recommended_angle: string;
  criteria_scores: RubricEvaluationItem[];
}

export interface DemoProposal {
  id: string;
  lead_id: string;
  company_name: string;
  doc_mode: DocMode;
  file_name: string;
  created_at: string;
  extracted_summary?: string;
  template_variables?: Record<string, string>;
  ai_content?: {
    proposal_title: string;
    identified_gaps: string[];
    proposed_solutions: string[];
    recommended_tier: 'Basic' | 'Pro' | 'Enterprise';
    packages: Array<{
      tier: 'Basic' | 'Pro' | 'Enterprise';
      name: string;
      price_idr: number;
      deliverables: string[];
    }>;
  };
}

export interface DemoOutreach {
  id: string;
  lead_id: string;
  proposal_id: string;
  company_name: string;
  city: string;
  phone: string | null;
  channel: OutreachChannel;
  subject: string | null;
  draft_message: string;
  approval_status: ApprovalStatus;
  revision_count: number;
  rejection_note: string | null;
  sent_at: string | null;
  test_email_status: 'SENT_VIA_RESEND' | 'SIMULATED_EMAIL_LOGGED' | 'SKIPPED' | null;
  sandbox_payload: Record<string, unknown> | null;
}

export interface DemoPreset {
  id: string;
  label: string;
  tag: string;
  prompt: string;
  docMode: DocMode;
  channel: OutreachChannel;
  threshold: number;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'apotek-pbf',
    label: 'Apotek -> Pabrik Obat',
    tag: 'Mode .docx',
    prompt:
      'Cari 5 pabrik obat atau distributor PBF resmi aktif di Lampung dengan rating minimal 4.0 dan memiliki kontak kantor untuk suplai apotek.',
    docMode: 'FILLED_DOCX',
    channel: 'WHATSAPP',
    threshold: 65,
  },
  {
    id: 'kafe-kopi',
    label: 'Kafe -> Supplier Kopi',
    tag: 'Mode PDF',
    prompt:
      'Cari 5 roastery atau pemasok biji kopi Arabika/Robusta aktif di Bandar Lampung dengan ulasan baik dan nomor WhatsApp kantor.',
    docMode: 'UPLOADED_PDF',
    channel: 'WHATSAPP',
    threshold: 65,
  },
  {
    id: 'dev-umkm',
    label: 'Developer -> Klinik/UMKM',
    tag: 'AI Proposal',
    prompt:
      'Cari 5 klinik kesehatan atau UMKM aktif di Lampung yang belum punya situs web resmi atau membutuhkan sistem reservasi online.',
    docMode: 'AI_PDF',
    channel: 'EMAIL',
    threshold: 70,
  },
];

const INITIAL_RUNS: DemoRun[] = [
  {
    id: 'run-preset-apotek',
    goal_prompt: DEMO_PRESETS[0]!.prompt,
    doc_mode: 'FILLED_DOCX',
    channel: 'WHATSAPP',
    score_threshold: 65,
    status: 'COMPLETED',
    data_source: 'GOOGLE_PLACES',
    model_source: 'SYSTEM',
    model_used: 'deepseek-reasoner',
    duration_ms: 24800,
    estimated_cost_idr: 185.5,
    created_at: '2026-12-20T14:02:00.000Z',
    rubric: {
      search_query: 'pabrik obat distributor PBF farmasi',
      target_city: 'Lampung',
      hard_filters: [
        { field: 'business_status', expected: 'OPERATIONAL' },
        { field: 'has_contact', expected: 'true' },
        { field: 'min_rating', expected: '>= 4.0' },
      ],
      weighted_criteria: [
        { id: 'c1', name: 'Kesesuaian Pabrik / PBF Resmi', weight: 35, type: 'SEMANTIC_LLM' },
        { id: 'c2', name: 'Reputasi & Rating Ulasan', weight: 25, type: 'NUMERIC_RULE' },
        { id: 'c3', name: 'Kelengkapan Kontak B2B', weight: 25, type: 'NUMERIC_RULE' },
        { id: 'c4', name: 'Kedekatan Wilayah Lampung', weight: 15, type: 'NUMERIC_RULE' },
      ],
      subtasks: [
        'Validasi permintaan B2B & bangun rubrik 100 poin',
        'Kueri Google Places API untuk PBF Lampung',
        'Audit tiap kandidat beserta kutipan bukti',
        'Auto-fill 5 variabel template .docx',
        'Antrekan draf WhatsApp ke Batch Approval Gate',
      ],
    },
    trace: [
      {
        id: 't1',
        timestamp: '21:02:01',
        agent: 'Orchestrator',
        tool: 'plan_subtasks',
        status: 'done',
        summary: 'Rubrik 4 kriteria (100 poin) dan 3 hard filter terkunci.',
        payload: { is_valid_b2b_request: true, total_weight: 100, target_city: 'Lampung' },
      },
      {
        id: 't2',
        timestamp: '21:02:04',
        agent: 'Auditor',
        tool: 'search_business_directory',
        status: 'done',
        summary: '5 kandidat diambil dari Google Places API (cache hit).',
        payload: { source: 'GOOGLE_PLACES', returned: 5, city: 'Lampung' },
      },
      {
        id: 't3',
        timestamp: '21:02:13',
        agent: 'Auditor',
        tool: 'evaluate_partner_rubric',
        status: 'done',
        summary: 'PT Farma Nusantara (88/100) & PT Bina Medika (79/100) lolos; 1 eceran gugur.',
        payload: { qualified: 2, disqualified: 1, threshold: 65 },
      },
      {
        id: 't4',
        timestamp: '21:02:19',
        agent: 'Document',
        tool: 'prepare_cooperation_doc',
        status: 'done',
        summary: '5 variabel {{placeholder}} terisi ke template .docx tanpa mengubah kop.',
        payload: { mode: 'FILLED_DOCX', placeholders_filled: 5, file: 'Surat_Kerjasama_PT_Farma_Nusantara.docx' },
      },
      {
        id: 't5',
        timestamp: '21:02:25',
        agent: 'Outreach',
        tool: 'stage_outreach_draft',
        status: 'done',
        summary: 'Draf dikunci di status PENDING_APPROVAL (Hard Lock FR-03).',
        payload: { approval_status: 'PENDING_APPROVAL', channel: 'WHATSAPP', words: 58 },
      },
    ],
  },
  {
    id: 'run-preset-developer',
    goal_prompt: DEMO_PRESETS[2]!.prompt,
    doc_mode: 'AI_PDF',
    channel: 'EMAIL',
    score_threshold: 70,
    status: 'COMPLETED',
    data_source: 'SIMULATED_FALLBACK',
    model_source: 'SYSTEM',
    model_used: 'deepseek-reasoner',
    duration_ms: 31200,
    estimated_cost_idr: 248,
    created_at: '2026-12-20T12:15:00.000Z',
    rubric: {
      search_query: 'klinik kesehatan UMKM kuliner',
      target_city: 'Bandar Lampung',
      hard_filters: [
        { field: 'business_status', expected: 'OPERATIONAL' },
        { field: 'city_match', expected: 'Lampung' },
      ],
      weighted_criteria: [
        { id: 'd1', name: 'Celah Digitalisasi (tanpa web/booking)', weight: 40, type: 'SEMANTIC_LLM' },
        { id: 'd2', name: 'Volume Pelanggan & Ulasan', weight: 25, type: 'NUMERIC_RULE' },
        { id: 'd3', name: 'Kesesuaian Klinik / UMKM', weight: 20, type: 'SEMANTIC_LLM' },
        { id: 'd4', name: 'Kontak Pengambil Keputusan', weight: 15, type: 'NUMERIC_RULE' },
      ],
      subtasks: [
        'Susun rubrik digitalisasi UMKM 100 poin',
        'Cari klinik/UMKM via Simulated Directory',
        'Render Proposal PDF 3 paket (Basic/Pro/Enterprise)',
        'Simpan draf Email ke Approval Gate',
      ],
    },
    trace: [
      {
        id: 'td1',
        timestamp: '19:15:02',
        agent: 'Orchestrator',
        tool: 'plan_subtasks',
        status: 'done',
        summary: 'Rubrik celah digitalisasi 100 poin disusun.',
        payload: { total_weight: 100, doc_mode: 'AI_PDF' },
      },
      {
        id: 'td2',
        timestamp: '19:15:11',
        agent: 'Auditor',
        tool: 'evaluate_partner_rubric',
        status: 'done',
        summary: 'Klinik Pratama Sehat Ceria meraih 82/100 (tanpa web, 62 ulasan).',
        payload: { company: 'Klinik Pratama Sehat Ceria', score: 82 },
      },
      {
        id: 'td3',
        timestamp: '19:15:26',
        agent: 'Document',
        tool: 'prepare_cooperation_doc',
        status: 'done',
        summary: 'Proposal PDF 3 paket selesai dirender (rekomendasi: Pro).',
        payload: { recommended_tier: 'Pro', packages: 3 },
      },
      {
        id: 'td4',
        timestamp: '19:15:33',
        agent: 'Outreach',
        tool: 'stage_outreach_draft',
        status: 'done',
        summary: 'Draf Email masuk antrean PENDING_APPROVAL.',
        payload: { channel: 'EMAIL', approval_status: 'PENDING_APPROVAL' },
      },
    ],
  },
  {
    id: 'run-preset-kopi',
    goal_prompt: DEMO_PRESETS[1]!.prompt,
    doc_mode: 'UPLOADED_PDF',
    channel: 'WHATSAPP',
    score_threshold: 65,
    status: 'PARTIAL_SUCCESS',
    data_source: 'GOOGLE_PLACES',
    model_source: 'SYSTEM',
    model_used: 'deepseek-chat',
    duration_ms: 18400,
    estimated_cost_idr: 92,
    created_at: '2026-12-20T09:30:00.000Z',
    rubric: {
      search_query: 'roastery supplier biji kopi',
      target_city: 'Bandar Lampung',
      hard_filters: [{ field: 'business_status', expected: 'OPERATIONAL' }],
      weighted_criteria: [
        { id: 'k1', name: 'Kapasitas Roastery / Grosir', weight: 40, type: 'SEMANTIC_LLM' },
        { id: 'k2', name: 'Rating & Konsistensi Ulasan', weight: 30, type: 'NUMERIC_RULE' },
        { id: 'k3', name: 'Kontak WhatsApp Aktif', weight: 30, type: 'NUMERIC_RULE' },
      ],
      subtasks: [
        'Ekstrak PDF unggahan (Tier 0)',
        'Cari roastery aktif di Bandar Lampung',
        'Antrekan penawaran WhatsApp',
      ],
    },
    trace: [
      {
        id: 'tk1',
        timestamp: '16:30:02',
        agent: 'Document',
        tool: 'prepare_cooperation_doc',
        status: 'done',
        summary: 'Ekstrak PDF unggahan selesai (Tier 0, 0 LLM call).',
        payload: { mode: 'UPLOADED_PDF', llm_calls: 0 },
      },
      {
        id: 'tk2',
        timestamp: '16:30:14',
        agent: 'Auditor',
        tool: 'upsert_lead_crm',
        status: 'warning',
        summary: 'Roastery Kopi Radin Inten (74/100) lolos; 1 kandidat tanpa kontak dilewati.',
        payload: { qualified: 1, skipped: 1 },
      },
    ],
  },
];

const INITIAL_LEADS: DemoLead[] = [
  {
    id: 'lead-farma-nusantara',
    last_run_id: 'run-preset-apotek',
    company_name: 'PT Farma Nusantara Lampung',
    category: 'Pabrik Farmasi & PBF',
    city: 'Bandar Lampung',
    address: 'Jl. Soekarno Hatta No. 88, Sukarame, Bandar Lampung',
    rating: 4.7,
    review_count: 48,
    business_status: 'OPERATIONAL',
    phone: '+62 721-555-0192',
    website: 'https://farmanusantara.co.id',
    data_source: 'GOOGLE_PLACES',
    qualification_score: 88,
    score_threshold: 65,
    status: 'DOC_READY',
    passed_hard_filters: true,
    failed_filter_reason: null,
    executive_summary:
      'Distributor PBF resmi aktif di Bandar Lampung dengan ulasan positif pengiriman grosir apotek dan kontak kantor lengkap.',
    recommended_angle: 'Tawarkan kontrak suplai rutin bulanan untuk Apotek Sehat Lampung.',
    criteria_scores: [
      {
        criterion_id: 'c1',
        criterion_name: 'Kesesuaian Pabrik / PBF Resmi',
        max_weight: 35,
        awarded_score: 33,
        evidence: 'Kategori terdaftar Pedagang Besar Farmasi; 4 ulasan menyebut suplai grosir apotek.',
      },
      {
        criterion_id: 'c2',
        criterion_name: 'Reputasi & Rating Ulasan',
        max_weight: 25,
        awarded_score: 23,
        evidence: 'Status OPERATIONAL dengan rating 4,7 dari 48 ulasan terverifikasi.',
      },
      {
        criterion_id: 'c3',
        criterion_name: 'Kelengkapan Kontak B2B',
        max_weight: 25,
        awarded_score: 20,
        evidence: 'Tersedia nomor telepon kantor (+62 721-555-0192) dan situs web resmi.',
      },
      {
        criterion_id: 'c4',
        criterion_name: 'Kedekatan Wilayah Lampung',
        max_weight: 15,
        awarded_score: 12,
        evidence: 'Berlokasi di Sukarame, Bandar Lampung (radius distribusi langsung).',
      },
    ],
  },
  {
    id: 'lead-klinik-sehat-ceria',
    last_run_id: 'run-preset-developer',
    company_name: 'Klinik Pratama Sehat Ceria',
    category: 'Klinik Kesehatan',
    city: 'Bandar Lampung',
    address: 'Jl. Teuku Umar No. 41, Kedaton, Bandar Lampung',
    rating: 4.4,
    review_count: 62,
    business_status: 'OPERATIONAL',
    phone: '+62 812-7700-1122',
    website: null,
    data_source: 'SIMULATED_FALLBACK',
    qualification_score: 82,
    score_threshold: 70,
    status: 'DOC_READY',
    passed_hard_filters: true,
    failed_filter_reason: null,
    executive_summary:
      'Klinik aktif bervolume pasien tinggi tanpa situs web resmi; beberapa ulasan mengeluhkan antrean pendaftaran manual.',
    recommended_angle: 'Ajukan paket Pro berupa situs profil + antrean reservasi WhatsApp otomatis.',
    criteria_scores: [
      {
        criterion_id: 'd1',
        criterion_name: 'Celah Digitalisasi (tanpa web/booking)',
        max_weight: 40,
        awarded_score: 36,
        evidence: 'Kolom websiteUri kosong; 3 ulasan menyebut antrean daftar masih manual di loket.',
      },
      {
        criterion_id: 'd2',
        criterion_name: 'Volume Pelanggan & Ulasan',
        max_weight: 25,
        awarded_score: 20,
        evidence: '62 ulasan aktif dalam 12 bulan terakhir (rating 4,4).',
      },
      {
        criterion_id: 'd3',
        criterion_name: 'Kesesuaian Klinik / UMKM',
        max_weight: 20,
        awarded_score: 16,
        evidence: 'Kategori medical_clinic dan operasional harian 08.00-21.00.',
      },
      {
        criterion_id: 'd4',
        criterion_name: 'Kontak Pengambil Keputusan',
        max_weight: 15,
        awarded_score: 10,
        evidence: 'Tersedia nomor resepsionis/admin WhatsApp (+62 812-7700-1122).',
      },
    ],
  },
  {
    id: 'lead-bina-medika',
    last_run_id: 'run-preset-apotek',
    company_name: 'PT Bina Medika Distribusi',
    category: 'Pedagang Besar Farmasi',
    city: 'Metro',
    address: 'Jl. Ahmad Yani No. 19, Metro Pusat, Lampung',
    rating: 4.5,
    review_count: 31,
    business_status: 'OPERATIONAL',
    phone: '+62 725-555-0144',
    website: 'https://binamedika-dist.id',
    data_source: 'GOOGLE_PLACES',
    qualification_score: 79,
    score_threshold: 65,
    status: 'QUALIFIED',
    passed_hard_filters: true,
    failed_filter_reason: null,
    executive_summary:
      'Distributor alat kesehatan & obat generik aktif di Kota Metro dengan rekam jejak pengiriman tepat waktu.',
    recommended_angle: 'Minta katalog harga grosir obat generik & ketentuan tempo 30 hari.',
    criteria_scores: [
      {
        criterion_id: 'c1',
        criterion_name: 'Kesesuaian Pabrik / PBF Resmi',
        max_weight: 35,
        awarded_score: 30,
        evidence: 'Berbadan PT distribusi farmasi dan alkes resmi.',
      },
      {
        criterion_id: 'c2',
        criterion_name: 'Reputasi & Rating Ulasan',
        max_weight: 25,
        awarded_score: 21,
        evidence: 'Rating 4,5 dari 31 ulasan dengan komentar kecepatan pengiriman.',
      },
      {
        criterion_id: 'c3',
        criterion_name: 'Kelengkapan Kontak B2B',
        max_weight: 25,
        awarded_score: 18,
        evidence: 'Nomor kantor dan portal web perusahaan terverifikasi.',
      },
      {
        criterion_id: 'c4',
        criterion_name: 'Kedekatan Wilayah Lampung',
        max_weight: 15,
        awarded_score: 10,
        evidence: 'Berlokasi di Kota Metro, Provinsi Lampung.',
      },
    ],
  },
  {
    id: 'lead-kopi-radin',
    last_run_id: 'run-preset-kopi',
    company_name: 'Roastery Kopi Radin Inten',
    category: 'Supplier Biji Kopi',
    city: 'Bandar Lampung',
    address: 'Jl. Pangeran Antasari No. 102, Bandar Lampung',
    rating: 4.8,
    review_count: 94,
    business_status: 'OPERATIONAL',
    phone: '+62 813-6900-4455',
    website: 'https://kopiradin.id',
    data_source: 'GOOGLE_PLACES',
    qualification_score: 74,
    score_threshold: 65,
    status: 'CONTACTED',
    passed_hard_filters: true,
    failed_filter_reason: null,
    executive_summary:
      'Roastery spesialis Robusta Lampung & Arabika dengan pasokan grosir kafe serta profil PDF sudah terkirim.',
    recommended_angle: 'Ajukan sampel 2 kg house blend untuk uji coba menu espresso.',
    criteria_scores: [
      {
        criterion_id: 'k1',
        criterion_name: 'Kapasitas Roastery / Grosir',
        max_weight: 40,
        awarded_score: 30,
        evidence: 'Menyediakan pasokan grosir biji sangrai kemasan 1 kg untuk kafe lokal.',
      },
      {
        criterion_id: 'k2',
        criterion_name: 'Rating & Konsistensi Ulasan',
        max_weight: 30,
        awarded_score: 24,
        evidence: 'Rating 4,8 dari 94 ulasan pelanggan.',
      },
      {
        criterion_id: 'k3',
        criterion_name: 'Kontak WhatsApp Aktif',
        max_weight: 30,
        awarded_score: 20,
        evidence: 'Nomor WhatsApp pemesanan B2B tercantum aktif.',
      },
    ],
  },
  {
    id: 'lead-apotek-eceran',
    last_run_id: 'run-preset-apotek',
    company_name: 'Apotek Eceran Sejahtera',
    category: 'Apotek Ritel',
    city: 'Bandar Lampung',
    address: 'Jl. Kartini No. 12, Tanjung Karang, Bandar Lampung',
    rating: 3.7,
    review_count: 14,
    business_status: 'OPERATIONAL',
    phone: null,
    website: null,
    data_source: 'GOOGLE_PLACES',
    qualification_score: 0,
    score_threshold: 65,
    status: 'DISQUALIFIED',
    passed_hard_filters: false,
    failed_filter_reason: 'Gagal hard filter: rating 3,7 (< 4,0), tanpa kontak kantor, dan berjenis apotek eceran.',
    executive_summary: 'Digugurkan otomatis pada Tier 0 karena bukan pabrik/PBF dan tidak memenuhi ambang rating.',
    recommended_angle: 'Tidak direkomendasikan untuk penawaran suplai B2B.',
    criteria_scores: [
      {
        criterion_id: 'c1',
        criterion_name: 'Kesesuaian Pabrik / PBF Resmi',
        max_weight: 35,
        awarded_score: 0,
        evidence: 'Terdaftar sebagai apotek ritel eceran, bukan distributor PBF.',
      },
    ],
  },
];

const INITIAL_PROPOSALS: DemoProposal[] = [
  {
    id: 'doc-farma-docx',
    lead_id: 'lead-farma-nusantara',
    company_name: 'PT Farma Nusantara Lampung',
    doc_mode: 'FILLED_DOCX',
    file_name: 'Surat_Kerjasama_PT_Farma_Nusantara.docx',
    created_at: '2026-12-20T14:02:19.000Z',
    template_variables: {
      nama_mitra: 'PT Farma Nusantara Lampung',
      alamat_mitra: 'Jl. Soekarno Hatta No. 88, Sukarame, Bandar Lampung',
      alasan_kecocokan: 'Distributor PBF resmi aktif di Bandar Lampung (rating 4,7; 48 ulasan).',
      tanggal: '20 Desember 2026',
      nama_pengirim: 'Apotek Sehat Lampung (Budi Santoso)',
    },
  },
  {
    id: 'doc-klinik-aipdf',
    lead_id: 'lead-klinik-sehat-ceria',
    company_name: 'Klinik Pratama Sehat Ceria',
    doc_mode: 'AI_PDF',
    file_name: 'Proposal_Digitalisasi_Klinik_Sehat_Ceria.pdf',
    created_at: '2026-12-20T12:15:26.000Z',
    ai_content: {
      proposal_title: 'Proposal Digitalisasi Layanan & Antrean Klinik Pratama Sehat Ceria',
      identified_gaps: [
        'Belum memiliki situs web resmi sehingga pasien kesulitan cek jadwal dokter.',
        'Ulasan pasien mencatat antrean pendaftaran loket masih manual.',
      ],
      proposed_solutions: [
        'Situs web profil klinik responsif dengan jadwal praktik terbarui.',
        'Formulir reservasi antrean online terhubung notifikasi WhatsApp.',
      ],
      recommended_tier: 'Pro',
      packages: [
        {
          tier: 'Basic',
          name: 'Profil Web Klinik',
          price_idr: 4500000,
          deliverables: ['Landing page profil & jadwal dokter', 'Integrasi peta & tombol WhatsApp'],
        },
        {
          tier: 'Pro',
          name: 'Web + Antrean Online',
          price_idr: 8500000,
          deliverables: ['Semua fitur Basic', 'Sistem booking nomor antrean', 'Dashboard admin klinik'],
        },
        {
          tier: 'Enterprise',
          name: 'Sistem Klinik Terpadu',
          price_idr: 15000000,
          deliverables: ['Semua fitur Pro', 'Rekam kunjungan pasien', 'Laporan harian otomatis'],
        },
      ],
    },
  },
  {
    id: 'doc-kopi-pdf',
    lead_id: 'lead-kopi-radin',
    company_name: 'Roastery Kopi Radin Inten',
    doc_mode: 'UPLOADED_PDF',
    file_name: 'Profil_Kafe_dan_Kerjasama.pdf',
    created_at: '2026-12-20T09:30:08.000Z',
    extracted_summary:
      'Profil usaha kedai kopi dan kebutuhan suplai biji sangrai 40 kg/bulan dengan skema pengiriman mingguan di Bandar Lampung.',
  },
];

const INITIAL_OUTREACH: DemoOutreach[] = [
  {
    id: 'out-farma-wa',
    lead_id: 'lead-farma-nusantara',
    proposal_id: 'doc-farma-docx',
    company_name: 'PT Farma Nusantara Lampung',
    city: 'Bandar Lampung',
    phone: '+62 721-555-0192',
    channel: 'WHATSAPP',
    subject: null,
    draft_message:
      'Halo Tim PT Farma Nusantara Lampung, saya Budi dari Apotek Sehat Lampung. Kami melihat reputasi distribusi PBF Anda sangat baik di Bandar Lampung dan ingin mengajukan kerja sama pengadaan stok rutin bulanan. Surat permohonan resmi telah kami siapkan pada tautan dokumen terlampir. Mohon info kontak sales untuk diskusi katalog.',
    approval_status: 'PENDING_APPROVAL',
    revision_count: 0,
    rejection_note: null,
    sent_at: null,
    test_email_status: null,
    sandbox_payload: null,
  },
  {
    id: 'out-klinik-email',
    lead_id: 'lead-klinik-sehat-ceria',
    proposal_id: 'doc-klinik-aipdf',
    company_name: 'Klinik Pratama Sehat Ceria',
    city: 'Bandar Lampung',
    phone: '+62 812-7700-1122',
    channel: 'EMAIL',
    subject: 'Usulan Sistem Reservasi & Web Resmi untuk Klinik Pratama Sehat Ceria',
    draft_message:
      'Yth. Pengelola Klinik Pratama Sehat Ceria,\n\nKami mencermati tingginya volume kunjungan klinik Anda (62 ulasan aktif) serta beberapa masukan pasien terkait antrean pendaftaran loket. Kami menyiapkan ringkasan solusi web jadwal dokter dan booking antrean pada Proposal PDF terlampir (termasuk opsi paket Pro).\n\nApabila berkenan, kami siap menjadwalkan demo singkat 15 menit minggu ini.',
    approval_status: 'PENDING_APPROVAL',
    revision_count: 0,
    rejection_note: null,
    sent_at: null,
    test_email_status: null,
    sandbox_payload: null,
  },
  {
    id: 'out-kopi-sent',
    lead_id: 'lead-kopi-radin',
    proposal_id: 'doc-kopi-pdf',
    company_name: 'Roastery Kopi Radin Inten',
    city: 'Bandar Lampung',
    phone: '+62 813-6900-4455',
    channel: 'WHATSAPP',
    subject: null,
    draft_message:
      'Halo Tim Roastery Kopi Radin Inten, kami dari kedai kopi lokal di Bandar Lampung tertarik memesan pasokan rutin biji sangrai 40 kg/bulan. Profil usaha kami terlampir. Apakah tersedia sampel 2 kg untuk uji coba minggu ini?',
    approval_status: 'SENT',
    revision_count: 0,
    rejection_note: null,
    sent_at: '2026-12-20T10:05:00.000Z',
    test_email_status: 'SIMULATED_EMAIL_LOGGED',
    sandbox_payload: {
      dispatch_mode: 'SANDBOX_ONLY',
      approved_by_human: true,
      channel: 'WHATSAPP',
      recipient: 'Roastery Kopi Radin Inten',
      attachment: 'Profil_Kafe_dan_Kerjasama.pdf',
      whatsapp_url: 'https://wa.me/6281369004455',
    },
  },
  {
    id: 'out-medika-rejected',
    lead_id: 'lead-bina-medika',
    proposal_id: 'doc-farma-docx',
    company_name: 'PT Bina Medika Distribusi',
    city: 'Metro',
    phone: '+62 725-555-0144',
    channel: 'EMAIL',
    subject: 'Permohonan Katalog Grosir PBF',
    draft_message: 'Halo PT Bina Medika Distribusi, mohon kirimkan daftar harga grosir obat generik.',
    approval_status: 'REJECTED',
    revision_count: 1,
    rejection_note: 'Tambahkan permintaan skema pembayaran tempo 30 hari.',
    sent_at: null,
    test_email_status: 'SKIPPED',
    sandbox_payload: null,
  },
];

export interface StartRunInput {
  goalPrompt: string;
  docMode: DocMode;
  scoreThreshold: number;
  channel: OutreachChannel;
  fileName?: string;
  placeholders?: string[];
}

export interface AddCustomBusinessInput {
  companyName: string;
  category: string;
  city: string;
  phone: string;
  notes: string;
  docMode: DocMode;
  channel: OutreachChannel;
  scoreThreshold: number;
}

interface DemoDataContextValue {
  runs: DemoRun[];
  leads: DemoLead[];
  proposals: DemoProposal[];
  outreach: DemoOutreach[];
  pendingCount: number;
  startSimulatedRun: (input: StartRunInput) => DemoRun;
  addCustomBusiness: (input: AddCustomBusinessInput) => { lead: DemoLead; run: DemoRun };
  updateOutreachDraft: (id: string, patch: { subject: string | null; draft_message: string }) => void;
  approveOutreachItems: (ids: string[], sendToTestEmail: boolean) => number;
  rejectOutreachItem: (id: string, note: string, regenerate: boolean) => { ok: boolean; error?: string };
  resetDemoStore: () => void;
}

const DemoDataContext = createContext<DemoDataContextValue | null>(null);

export function normalizeWaUrl(phone: string | null, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function DemoDataProvider({ children }: { children: ReactNode }) {
  const [runs, setRuns] = useState<DemoRun[]>(INITIAL_RUNS);
  const [leads, setLeads] = useState<DemoLead[]>(INITIAL_LEADS);
  const [proposals, setProposals] = useState<DemoProposal[]>(INITIAL_PROPOSALS);
  const [outreach, setOutreach] = useState<DemoOutreach[]>(INITIAL_OUTREACH);

  const startSimulatedRun = useCallback((input: StartRunInput): DemoRun => {
    const idSuffix = Date.now().toString(36).slice(-4);
    const runId = `run-${idSuffix}`;
    const leadId = `lead-${idSuffix}`;
    const docId = `doc-${idSuffix}`;
    const outId = `out-${idSuffix}`;
    const nowIso = new Date().toISOString();
    const timeLabel = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());

    const isClinic = /klinik|umkm|web|developer/i.test(input.goalPrompt);
    const isCoffee = /kopi|kafe|roastery/i.test(input.goalPrompt);
    const companyName = isClinic
      ? `Klinik Medika Prima ${idSuffix.toUpperCase()}`
      : isCoffee
        ? `Roastery Saburai ${idSuffix.toUpperCase()}`
        : `PT Distribusi Farmasi Jaya ${idSuffix.toUpperCase()}`;
    const category = isClinic
      ? 'Klinik Kesehatan'
      : isCoffee
        ? 'Supplier Biji Kopi'
        : 'Distributor PBF Resmi';
    const score = Math.max(input.scoreThreshold + 11, 78);

    const newRun: DemoRun = {
      id: runId,
      goal_prompt: input.goalPrompt.trim(),
      doc_mode: input.docMode,
      channel: input.channel,
      score_threshold: input.scoreThreshold,
      status: 'COMPLETED',
      data_source: 'GOOGLE_PLACES',
      model_source: 'SYSTEM',
      model_used: 'deepseek-reasoner',
      duration_ms: 21400,
      estimated_cost_idr: 162.4,
      created_at: nowIso,
      rubric: {
        search_query: category,
        target_city: 'Lampung',
        hard_filters: [
          { field: 'business_status', expected: 'OPERATIONAL' },
          { field: 'has_contact', expected: 'true' },
        ],
        weighted_criteria: [
          { id: 'r1', name: `Kesesuaian ${category}`, weight: 40, type: 'SEMANTIC_LLM' },
          { id: 'r2', name: 'Status Aktif & Reputasi', weight: 30, type: 'NUMERIC_RULE' },
          { id: 'r3', name: 'Kelengkapan Kontak B2B', weight: 30, type: 'NUMERIC_RULE' },
        ],
        subtasks: [
          'Susun Dynamic Qualification Rubric (100 poin)',
          'Kueri Google Places API (New)',
          'Evaluasi skor + kutipan evidence',
          `Siapkan dokumen (${input.docMode})`,
          'Kunci draf ke Batch Approval Gate',
        ],
      },
      trace: [
        {
          id: `${runId}-1`,
          timestamp: timeLabel,
          agent: 'Orchestrator',
          tool: 'plan_subtasks',
          status: 'done',
          summary: 'Rubrik 3 kriteria (100 poin) terbentuk.',
          payload: { is_valid_b2b_request: true, total_weight: 100, threshold: input.scoreThreshold },
        },
        {
          id: `${runId}-2`,
          timestamp: timeLabel,
          agent: 'Auditor',
          tool: 'search_business_directory',
          status: 'done',
          summary: `Kandidat ${companyName} ditemukan dan lolos verifikasi awal.`,
          payload: { source: 'GOOGLE_PLACES', candidates: 5 },
        },
        {
          id: `${runId}-3`,
          timestamp: timeLabel,
          agent: 'Auditor',
          tool: 'evaluate_partner_rubric',
          status: 'done',
          summary: `${companyName} meraih skor ${score}/100 (ambang ${input.scoreThreshold}).`,
          payload: { company: companyName, score, passed: true },
        },
        {
          id: `${runId}-4`,
          timestamp: timeLabel,
          agent: 'Document',
          tool: 'prepare_cooperation_doc',
          status: 'done',
          summary: `Dokumen ${input.docMode} siap dilampirkan.`,
          payload: { mode: input.docMode, file: input.fileName ?? `${companyName}.pdf` },
        },
        {
          id: `${runId}-5`,
          timestamp: timeLabel,
          agent: 'Outreach',
          tool: 'stage_outreach_draft',
          status: 'done',
          summary: 'Draf dikunci di Approval Gate menunggu persetujuan manusia.',
          payload: { approval_status: 'PENDING_APPROVAL', channel: input.channel },
        },
      ],
    };

    const newLead: DemoLead = {
      id: leadId,
      last_run_id: runId,
      company_name: companyName,
      category,
      city: 'Bandar Lampung',
      address: 'Jl. Zainal Abidin Pagar Alam No. 55, Bandar Lampung',
      rating: 4.6,
      review_count: 37,
      business_status: 'OPERATIONAL',
      phone: '+62 812-7200-8899',
      website: isClinic ? null : 'https://mitra-lampung.co.id',
      data_source: 'GOOGLE_PLACES',
      qualification_score: score,
      score_threshold: input.scoreThreshold,
      status: 'DOC_READY',
      passed_hard_filters: true,
      failed_filter_reason: null,
      executive_summary: `${companyName} memenuhi kriteria utama dengan status operasional aktif dan kontak terverifikasi.`,
      recommended_angle: `Ajukan diskusi kerja sama langsung via ${input.channel}.`,
      criteria_scores: [
        {
          criterion_id: 'r1',
          criterion_name: `Kesesuaian ${category}`,
          max_weight: 40,
          awarded_score: 34,
          evidence: `Profil kategori cocok langsung dengan ${category} di Bandar Lampung.`,
        },
        {
          criterion_id: 'r2',
          criterion_name: 'Status Aktif & Reputasi',
          max_weight: 30,
          awarded_score: 24,
          evidence: 'OPERATIONAL dengan rating 4,6 (37 ulasan).',
        },
        {
          criterion_id: 'r3',
          criterion_name: 'Kelengkapan Kontak B2B',
          max_weight: 30,
          awarded_score: Math.max(15, score - 58),
          evidence: 'Tersedia nomor kontak bisnis aktif (+62 812-7200-8899).',
        },
      ],
    };

    const newProposal: DemoProposal = {
      id: docId,
      lead_id: leadId,
      company_name: companyName,
      doc_mode: input.docMode,
      file_name:
        input.docMode === 'FILLED_DOCX'
          ? `Kerjasama_${companyName.replace(/\s+/g, '_')}.docx`
          : input.docMode === 'UPLOADED_PDF'
            ? input.fileName ?? 'Profil_Usaha_Kerjasama.pdf'
            : `Proposal_${companyName.replace(/\s+/g, '_')}.pdf`,
      created_at: nowIso,
      extracted_summary:
        input.docMode === 'UPLOADED_PDF'
          ? 'Ringkasan dokumen PDF diekstrak pada Tier 0 tanpa pemanggilan LLM.'
          : undefined,
      template_variables:
        input.docMode === 'FILLED_DOCX'
          ? {
              nama_mitra: companyName,
              alamat_mitra: newLead.address,
              alasan_kecocokan: newLead.executive_summary,
              tanggal: '20 Desember 2026',
              nama_pengirim: 'Apotek Sehat Lampung',
            }
          : undefined,
      ai_content:
        input.docMode === 'AI_PDF'
          ? {
              proposal_title: `Proposal Kerja Sama ${companyName}`,
              identified_gaps: ['Proses pemesanan & informasi layanan belum terdigitalisasi.'],
              proposed_solutions: ['Portal layanan responsif + alur kontak cepat B2B.'],
              recommended_tier: 'Pro',
              packages: [
                { tier: 'Basic', name: 'Paket Dasar', price_idr: 4500000, deliverables: ['Profil web', 'Kontak cepat'] },
                { tier: 'Pro', name: 'Paket Optimal', price_idr: 8500000, deliverables: ['Semua Basic', 'Formulir & dashboard'] },
                { tier: 'Enterprise', name: 'Paket Lengkap', price_idr: 15000000, deliverables: ['Semua Pro', 'Integrasi penuh'] },
              ],
            }
          : undefined,
    };

    const newOutreach: DemoOutreach = {
      id: outId,
      lead_id: leadId,
      proposal_id: docId,
      company_name: companyName,
      city: newLead.city,
      phone: newLead.phone,
      channel: input.channel,
      subject: input.channel === 'EMAIL' ? `Penawaran Kerja Sama untuk ${companyName}` : null,
      draft_message: `Halo Tim ${companyName}, kami telah meninjau profil usaha Anda di ${newLead.city} dan menyiapkan dokumen penawaran (${newProposal.file_name}). Mohon konfirmasi waktu singkat untuk berdiskusi minggu ini.`,
      approval_status: 'PENDING_APPROVAL',
      revision_count: 0,
      rejection_note: null,
      sent_at: null,
      test_email_status: null,
      sandbox_payload: null,
    };

    setRuns((prev) => [newRun, ...prev]);
    setLeads((prev) => [newLead, ...prev]);
    setProposals((prev) => [newProposal, ...prev]);
    setOutreach((prev) => [newOutreach, ...prev]);
    return newRun;
  }, []);

  const addCustomBusiness = useCallback((input: AddCustomBusinessInput) => {
    const idSuffix = Date.now().toString(36).slice(-4);
    const runId = `run-custom-${idSuffix}`;
    const leadId = `lead-custom-${idSuffix}`;
    const docId = `doc-custom-${idSuffix}`;
    const outId = `out-custom-${idSuffix}`;
    const nowIso = new Date().toISOString();
    const score = Math.max(input.scoreThreshold + 9, 76);

    const lead: DemoLead = {
      id: leadId,
      last_run_id: runId,
      company_name: input.companyName.trim(),
      category: input.category.trim(),
      city: input.city.trim(),
      address: `${input.city.trim()}, Indonesia`,
      rating: null,
      review_count: 0,
      business_status: 'OPERATIONAL',
      phone: input.phone.trim() || null,
      website: null,
      data_source: 'CUSTOM_INPUT',
      qualification_score: score,
      score_threshold: input.scoreThreshold,
      status: 'DOC_READY',
      is_custom: true,
      passed_hard_filters: true,
      failed_filter_reason: null,
      executive_summary: input.notes.trim() || `Kandidat kustom ${input.companyName} lolos evaluasi rubrik.`,
      recommended_angle: `Hubungi ${input.companyName} dengan dokumen penawaran terlampir.`,
      criteria_scores: [
        {
          criterion_id: 'custom-1',
          criterion_name: 'Kesesuaian Kategori Bisnis',
          max_weight: 50,
          awarded_score: 41,
          evidence: `Input kustom: ${input.category} di ${input.city}.`,
        },
        {
          criterion_id: 'custom-2',
          criterion_name: 'Kelengkapan Konteks & Kontak',
          max_weight: 50,
          awarded_score: score - 41,
          evidence: input.notes.trim() || 'Kontak bisnis disediakan langsung oleh pengguna.',
        },
      ],
    };

    const run: DemoRun = {
      id: runId,
      goal_prompt: `Custom Input: ${input.companyName} (${input.category}, ${input.city})`,
      doc_mode: input.docMode,
      channel: input.channel,
      score_threshold: input.scoreThreshold,
      status: 'COMPLETED',
      data_source: 'CUSTOM_INPUT',
      model_source: 'SYSTEM',
      model_used: 'deepseek-reasoner',
      duration_ms: 9800,
      estimated_cost_idr: 64,
      created_at: nowIso,
      rubric: {
        search_query: input.companyName,
        target_city: input.city,
        hard_filters: [{ field: 'business_status', expected: 'OPERATIONAL' }],
        weighted_criteria: [
          { id: 'custom-1', name: 'Kesesuaian Kategori Bisnis', weight: 50, type: 'SEMANTIC_LLM' },
          { id: 'custom-2', name: 'Kelengkapan Konteks & Kontak', weight: 50, type: 'NUMERIC_RULE' },
        ],
        subtasks: ['Evaluasi kandidat kustom', 'Siapkan dokumen', 'Antrekan ke Approval Gate'],
      },
      trace: [
        {
          id: `${runId}-1`,
          timestamp: 'Baru saja',
          agent: 'Auditor',
          tool: 'evaluate_partner_rubric',
          status: 'done',
          summary: `${input.companyName} meraih ${score}/100 (CUSTOM_INPUT).`,
          payload: { is_custom: true, score },
        },
      ],
    };

    const proposal: DemoProposal = {
      id: docId,
      lead_id: leadId,
      company_name: lead.company_name,
      doc_mode: input.docMode,
      file_name: `Dokumen_${lead.company_name.replace(/\s+/g, '_')}.${input.docMode === 'FILLED_DOCX' ? 'docx' : 'pdf'}`,
      created_at: nowIso,
      extracted_summary: `Disiapkan khusus untuk kandidat kustom ${lead.company_name}.`,
    };

    const draft: DemoOutreach = {
      id: outId,
      lead_id: leadId,
      proposal_id: docId,
      company_name: lead.company_name,
      city: lead.city,
      phone: lead.phone,
      channel: input.channel,
      subject: input.channel === 'EMAIL' ? `Penawaran Kerja Sama untuk ${lead.company_name}` : null,
      draft_message: `Halo Tim ${lead.company_name}, kami menyiapkan penawaran kerja sama khusus untuk ${lead.category} di ${lead.city}. Dokumen lengkap terlampir.`,
      approval_status: 'PENDING_APPROVAL',
      revision_count: 0,
      rejection_note: null,
      sent_at: null,
      test_email_status: null,
      sandbox_payload: null,
    };

    setRuns((prev) => [run, ...prev]);
    setLeads((prev) => [lead, ...prev]);
    setProposals((prev) => [proposal, ...prev]);
    setOutreach((prev) => [draft, ...prev]);
    return { lead, run };
  }, []);

  const updateOutreachDraft = useCallback(
    (id: string, patch: { subject: string | null; draft_message: string }) => {
      setOutreach((prev) =>
        prev.map((item) =>
          item.id === id && item.approval_status === 'PENDING_APPROVAL'
            ? { ...item, subject: patch.subject, draft_message: patch.draft_message }
            : item,
        ),
      );
    },
    [],
  );

  const approveOutreachItems = useCallback((ids: string[], sendToTestEmail: boolean): number => {
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    let processed = 0;
    const contactedLeadIds = new Set<string>();

    setOutreach((prev) =>
      prev.map((item) => {
        if (!idSet.has(item.id) || item.approval_status !== 'PENDING_APPROVAL') return item;
        processed += 1;
        contactedLeadIds.add(item.lead_id);
        return {
          ...item,
          approval_status: 'SENT',
          sent_at: nowIso,
          test_email_status: sendToTestEmail ? 'SIMULATED_EMAIL_LOGGED' : 'SKIPPED',
          sandbox_payload: {
            dispatch_mode: 'SANDBOX_ONLY',
            approved_by_human: true,
            channel: item.channel,
            recipient: item.company_name,
            sent_at: nowIso,
            whatsapp_url: normalizeWaUrl(item.phone, item.draft_message),
          },
        };
      }),
    );

    if (contactedLeadIds.size > 0) {
      setLeads((prev) =>
        prev.map((lead) =>
          contactedLeadIds.has(lead.id) ? { ...lead, status: 'CONTACTED' } : lead,
        ),
      );
    }

    return processed;
  }, []);

  const rejectOutreachItem = useCallback(
    (id: string, note: string, regenerate: boolean): { ok: boolean; error?: string } => {
      const target = outreach.find((o) => o.id === id);
      if (!target || target.approval_status !== 'PENDING_APPROVAL') {
        return { ok: false, error: 'Draf sudah diproses.' };
      }
      if (regenerate && target.revision_count >= 2) {
        return { ok: false, error: 'Batas revisi AI (2/2) tercapai.' };
      }

      setOutreach((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (regenerate) {
            const nextRev = item.revision_count + 1;
            return {
              ...item,
              revision_count: nextRev,
              rejection_note: note,
              draft_message: `${item.draft_message}\n\nCatatan tambahan: ${note}`,
            };
          }
          return {
            ...item,
            approval_status: 'REJECTED',
            rejection_note: note,
          };
        }),
      );

      return { ok: true };
    },
    [outreach],
  );

  const resetDemoStore = useCallback(() => {
    setRuns(INITIAL_RUNS);
    setLeads(INITIAL_LEADS);
    setProposals(INITIAL_PROPOSALS);
    setOutreach(INITIAL_OUTREACH);
  }, []);

  const pendingCount = useMemo(
    () => outreach.filter((item) => item.approval_status === 'PENDING_APPROVAL').length,
    [outreach],
  );

  const value = useMemo<DemoDataContextValue>(
    () => ({
      runs,
      leads,
      proposals,
      outreach,
      pendingCount,
      startSimulatedRun,
      addCustomBusiness,
      updateOutreachDraft,
      approveOutreachItems,
      rejectOutreachItem,
      resetDemoStore,
    }),
    [
      runs,
      leads,
      proposals,
      outreach,
      pendingCount,
      startSimulatedRun,
      addCustomBusiness,
      updateOutreachDraft,
      approveOutreachItems,
      rejectOutreachItem,
      resetDemoStore,
    ],
  );

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export function useDemoData(): DemoDataContextValue {
  const ctx = useContext(DemoDataContext);
  if (!ctx) {
    throw new Error('useDemoData harus dipakai di dalam <DemoDataProvider>.');
  }
  return ctx;
}
