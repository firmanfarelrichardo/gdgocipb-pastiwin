import { requireSupabaseAdmin } from '../config/supabase.js';
import { AppError } from './errors.js';

export interface SeedWorkspaceResult {
  seededLeads: number;
  sampleRunId: string;
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * Mengisi data contoh awal secara idempoten (1 agent_run Preset 1 lengkap untuk Replay Trace,
 * 3 leads dengan rincian evidence, 2 dokumen kerja sama contoh, dan antrean outreach).
 * Selaras dengan supabase/seed.ts (D3-01 / D3-11).
 */
export async function seedWorkspace(workspaceId: string): Promise<SeedWorkspaceResult> {
  const supabase = requireSupabaseAdmin();

  const existingRuns = await supabase
    .from('agent_runs')
    .select('id')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(1);

  if (existingRuns.error) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memeriksa riwayat seed workspace.');
  }

  let sampleRunId = existingRuns.data?.[0]?.id as string | undefined;

  if (!sampleRunId) {
    const baseTime = Date.now() - 24_800;
    const at = (offsetMs: number) => new Date(baseTime + offsetMs).toISOString();

    const dynamicRubric = {
      is_valid_b2b_request: true,
      rejection_reason: null,
      search_query: 'pabrik obat PBF farmasi Lampung',
      target_city: 'Lampung',
      hard_filters: [
        {
          field: 'business_status',
          expected: 'OPERATIONAL',
          reason: 'Mitra wajib masih aktif beroperasi.',
        },
        {
          field: 'min_rating',
          expected: '4.0',
          reason: 'Reputasi minimal rating 4.0.',
        },
      ],
      weighted_criteria: [
        {
          id: 'c1',
          name: 'Kesesuaian Pabrik/PBF',
          type: 'SEMANTIC_LLM',
          description: 'Pabrik farmasi atau distributor PBF resmi, bukan apotek eceran',
          weight: 35,
        },
        {
          id: 'c2',
          name: 'Reputasi & Ulasan',
          type: 'NUMERIC_RULE',
          description: 'Rating dan jumlah ulasan Google Places',
          weight: 25,
        },
        {
          id: 'c3',
          name: 'Kelengkapan Kontak Resmi',
          type: 'NUMERIC_RULE',
          description: 'Memiliki nomor telepon kantor atau situs web resmi',
          weight: 25,
        },
        {
          id: 'c4',
          name: 'Wilayah Lampung',
          type: 'SEMANTIC_LLM',
          description: 'Berlokasi di wilayah Lampung',
          weight: 15,
        },
      ],
      subtasks: [
        'Susun Dynamic Qualification Rubric untuk pabrik obat/PBF Lampung',
        'Cari kandidat bisnis melalui direktori resmi',
        'Audit kelayakan berbasis bukti (evidence grounding)',
        'Siapkan dokumen kerja sama & draf outreach ke Approval Gate',
      ],
    };

    const runInsert = await supabase
      .from('agent_runs')
      .insert({
        workspace_id: workspaceId,
        goal_prompt:
          'Cari 5 pabrik obat atau PBF resmi yang aktif di Lampung, rating minimal 4.0, dan memiliki kontak kantor untuk kerja sama suplai apotek.',
        dynamic_rubric_json: dynamicRubric,
        score_threshold: 65,
        doc_mode: 'FILLED_DOCX',
        subtasks_json: dynamicRubric.subtasks,
        tool_trace_json: [
          {
            type: 'RUBRIC_CREATED',
            timestamp: at(2_200),
            agent: 'Mini CEO Orchestrator',
            tool: 'plan_subtasks',
            status: 'done',
            payload: {
              rubric: dynamicRubric,
              hard_filters: dynamicRubric.hard_filters,
              weighted_criteria: dynamicRubric.weighted_criteria,
              subtasks: dynamicRubric.subtasks,
              totalWeight: 100,
            },
          },
          {
            type: 'TOOL_CALL',
            timestamp: at(6_400),
            agent: 'Prospect & Auditor Agent',
            tool: 'search_business_directory',
            status: 'done',
            payload: { found: 3, dataSource: 'SIMULATED_FALLBACK', city: 'Lampung' },
          },
          {
            type: 'LEAD_AUDITED',
            timestamp: at(12_800),
            agent: 'Prospect & Auditor Agent',
            tool: 'evaluate_partner_rubric',
            status: 'done',
            payload: {
              companyName: 'PT Farma Nusantara Lampung',
              city: 'Bandar Lampung',
              score: 88,
              threshold: 65,
              qualified: true,
              status: 'QUALIFIED',
            },
          },
          {
            type: 'LEAD_AUDITED',
            timestamp: at(15_600),
            agent: 'Prospect & Auditor Agent',
            tool: 'evaluate_partner_rubric',
            status: 'done',
            payload: {
              companyName: 'PT Medika Lampung Sejahtera',
              city: 'Bandar Lampung',
              score: 79,
              threshold: 65,
              qualified: true,
              status: 'QUALIFIED',
            },
          },
          {
            type: 'LEAD_AUDITED',
            timestamp: at(17_900),
            agent: 'Prospect & Auditor Agent',
            tool: 'evaluate_partner_rubric',
            status: 'warning',
            payload: {
              companyName: 'Apotek Eceran Maju Jaya',
              city: 'Bandar Lampung',
              score: 32,
              threshold: 65,
              qualified: false,
              status: 'DISQUALIFIED',
            },
          },
          {
            type: 'DOC_READY',
            timestamp: at(20_800),
            agent: 'Document & Proposal Agent',
            tool: 'prepare_cooperation_doc',
            status: 'done',
            payload: {
              companyName: 'PT Farma Nusantara Lampung',
              docMode: 'FILLED_DOCX',
              fileUrl: '/templates/template_kerjasama_apotek.docx',
            },
          },
          {
            type: 'DRAFT_STAGED',
            timestamp: at(23_100),
            agent: 'Outreach & Reviser Agent',
            tool: 'stage_outreach_draft',
            status: 'done',
            payload: {
              companyName: 'PT Farma Nusantara Lampung',
              channel: 'WHATSAPP',
              approvalStatus: 'PENDING_APPROVAL',
            },
          },
          {
            type: 'COMPLETE',
            timestamp: at(24_800),
            status: 'done',
            payload: {
              status: 'COMPLETED',
              qualifiedCount: 2,
              disqualifiedCount: 1,
              failedCount: 0,
              dataSource: 'SIMULATED_FALLBACK',
              estimatedCostIdr: 185.5,
              durationMs: 24800,
            },
          },
        ],
        token_usage_json: { promptTokens: 1820, completionTokens: 640, estimatedCostIdr: 185.5 },
        estimated_cost_idr: 185.5,
        model_source: 'SYSTEM',
        model_used: 'deepseek-reasoner',
        data_source: 'SIMULATED_FALLBACK',
        duration_ms: 24800,
        status: 'COMPLETED',
      })
      .select('id')
      .single();

    if (runInsert.error || !runInsert.data) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat contoh eksekusi agen.');
    }
    sampleRunId = runInsert.data.id as string;
  }

  const sampleLeads = [
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_pbf_lampung_01',
      company_name: 'PT Farma Nusantara Lampung',
      category: 'Pabrik Farmasi & PBF',
      city: 'Bandar Lampung',
      address: 'Jl. Soekarno Hatta Km 7, Bandar Lampung',
      contact_info_json: {
        phone: '0721-555123',
        office_phone: '0721-555123',
        whatsapp_number: '0812-7215-5123',
        email: 'pengadaan@farmanusantara.co.id',
        pic_name: 'Ibu Rina (Manajer Pengadaan)',
        website: 'https://farmanusantara.co.id',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.7,
        userRatingCount: 48,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 88,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 32,
            evidence:
              'Kategori bisnis tercatat sebagai Pabrik Farmasi & PBF dengan distribusi grosir resmi.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 22,
            evidence: 'Rating Google Places 4.7 dari 48 ulasan mitra apotek di Bandar Lampung.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 21,
            evidence:
              'Tersedia nomor telepon kantor 0721-555123 dan situs resmi farmanusantara.co.id.',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 13,
            evidence: 'Berlokasi di Jl. Soekarno Hatta Km 7, Bandar Lampung.',
          },
        ],
        executive_summary:
          'Distributor PBF resmi di Bandar Lampung dengan reputasi ulasan 4.7 dan kontak kantor lengkap.',
        recommended_angle: 'Tawarkan kerja sama pengadaan rutin bulanan untuk Apotek Sehat Lampung.',
        identified_problems: [
          'Membutuhkan mitra apotek ritel berizin lengkap dengan permintaan obat generik & vitamin yang stabil setiap bulan.',
          'Sering menghadapi pola pemesanan mendadak dari apotek kecil tanpa jadwal restok terencana.',
        ],
        our_solutions: [
          'Apotek Sehat Lampung berkomitmen pada kontrak pemesanan terjadwal (mingguan/bulanan) senilai Rp 15-50 juta/bulan.',
          'Seluruh dokumen legalitas SIA, SIPA aktif, dan NPWP siap dilampirkan sejak awal untuk mempercepat onboarding mitra.',
        ],
        collaboration_value:
          'PT Farma Nusantara memperoleh mitra outlet aktif berpembayaran tertib, sementara Apotek Sehat Lampung mengamankan pasokan obat esensial resmi dengan harga distributor.',
      },
      status: 'DOC_READY',
      is_custom: false,
    },
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_pbf_lampung_02',
      company_name: 'PT Medika Lampung Sejahtera',
      category: 'Pedagang Besar Farmasi',
      city: 'Bandar Lampung',
      address: 'Jl. Antasari No. 42, Bandar Lampung',
      contact_info_json: {
        phone: '0721-778901',
        office_phone: '0721-778901',
        whatsapp_number: '0813-7789-0100',
        email: 'sales@medikalampung.id',
        pic_name: 'Pak Hendra (Sales B2B)',
        website: 'https://medikalampung.id',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.5,
        userRatingCount: 31,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 79,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 30,
            evidence:
              'Terdaftar sebagai Pedagang Besar Farmasi yang melayani pengiriman rutin ke apotek.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 19,
            evidence: 'Rating 4.5 dari 31 ulasan pelanggan bisnis di Bandar Lampung.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 18,
            evidence: 'Tersedia nomor telepon kantor 0721-778901 dan situs medikalampung.id.',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 12,
            evidence: 'Berlokasi di Jl. Antasari No. 42, Bandar Lampung.',
          },
        ],
        executive_summary:
          'PBF aktif wilayah Lampung dengan pengiriman rutin ke apotek mitra dan layanan responsif.',
        recommended_angle: 'Tekankan kebutuhan stok obat generik dan vitamin secara terjadwal.',
        identified_problems: [
          'Perlu memperluas jaringan apotek aktif di pusat kota Bandar Lampung dengan tingkat repeat order tinggi.',
          'Membutuhkan kejelasan estimasi volume bulanan untuk menjaga perputaran stok obat generik.',
        ],
        our_solutions: [
          'Memberikan jadwal permintaan rutin obat generik, vitamin, dan alkes dengan proyeksi kuantitas yang terukur.',
          'Skema pembayaran disiplin termin 14-30 hari yang meringankan pengelolaan piutang distributor.',
        ],
        collaboration_value:
          'Sinergi distribusi rutin yang mempercepat perputaran stok PT Medika Lampung sekaligus menjaga ketersediaan obat di Apotek Sehat Lampung.',
      },
      status: 'CONTACTED',
      is_custom: false,
    },
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_pbf_lampung_shortlist_04',
      company_name: 'PT Sinar Pharma Mandiri',
      category: 'Pedagang Besar Farmasi',
      city: 'Bandar Lampung',
      address: 'Jl. ZA Pagar Alam No. 118, Bandar Lampung',
      contact_info_json: {
        phone: '0721-482100',
        office_phone: '0721-482100',
        website: 'https://sinarpharma.co.id',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.6,
        userRatingCount: 27,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 84,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 31,
            evidence: 'PBF resmi penyalur obat generik & alkes di wilayah Bandar Lampung.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 21,
            evidence: 'Rating 4.6 dari 27 ulasan mitra klinik dan apotek.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 19,
            evidence: 'Memiliki telepon kabel kantor 0721-482100 dan situs sinarpharma.co.id.',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 13,
            evidence: 'Berlokasi di Jl. ZA Pagar Alam No. 118, Bandar Lampung.',
          },
        ],
        executive_summary:
          'PBF aktif di Bandar Lampung yang telah dipilih manusia untuk dilanjutkan ke Document Studio (kontak masih telepon kabel kantor).',
        recommended_angle:
          'Tawarkan kerja sama suplai bulanan dan lengkapi nomor WhatsApp/email PIC sebelum kirim.',
        identified_problems: [
          'Kanal komunikasi pemesanan masih bergantung pada telepon kabel kantor (0721-482100) sehingga proses koordinasi order reguler rentan lambat.',
          'Membutuhkan mitra apotek berizin lengkap di koridor Kedaton/Bandar Lampung dengan volume order rutin untuk menstabilkan penjualan PBF.',
        ],
        our_solutions: [
          'Apotek Sehat Lampung menawarkan skema pengadaan terstruktur (PO rutin bulanan & daftar SKU tetap) sehingga alur order lebih efisien bagi tim sales PBF.',
          'Kelengkapan SIA, SIPA, dan NPWP kami mempercepat registrasi pelanggan B2B tanpa hambatan verifikasi legalitas.',
        ],
        collaboration_value:
          'PT Sinar Pharma Mandiri mendapatkan akun apotek reguler bervolume stabil di Bandar Lampung, sementara kami memperoleh jalur suplai obat & alkes resmi yang dekat.',
      },
      status: 'SHORTLISTED',
      is_custom: false,
    },
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_apotek_eceran_03',
      company_name: 'Apotek Eceran Maju Jaya',
      category: 'Apotek Eceran',
      city: 'Bandar Lampung',
      address: 'Jl. Teuku Umar No. 19, Bandar Lampung',
      contact_info_json: {
        phone: '0721-334455',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.1,
        userRatingCount: 14,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 32,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 5,
            evidence:
              'Kategori bisnis adalah Apotek Eceran ritel, bukan pabrik farmasi atau distributor PBF.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 10,
            evidence: 'Rating 4.1 dengan 14 ulasan konsumen ritel.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 7,
            evidence: 'Hanya tersedia telepon lokal 0721-334455 tanpa situs resmi.',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 10,
            evidence: 'Berlokasi di Bandar Lampung.',
          },
        ],
        executive_summary:
          'Merupakan apotek ritel eceran, bukan pabrik farmasi maupun distributor PBF.',
        recommended_angle: 'Tidak direkomendasikan untuk kerja sama pemasok grosir.',
      },
      status: 'DISQUALIFIED',
      is_custom: false,
    },
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_alkes_lampung_05',
      company_name: 'PT Nusantara Alkes Lampung',
      category: 'Distributor Alat Kesehatan',
      city: 'Bandar Lampung',
      address: 'Jl. ZA Pagar Alam No. 112, Kedaton, Bandar Lampung',
      contact_info_json: {
        phone: '0813-7911-2244',
        whatsapp_number: '0813-7911-2244',
        email: 'partnership@nusantaraalkes.co.id',
        pic_name: 'Bapak Hendra Wijaya',
        website: 'https://nusantaraalkes.co.id',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.8,
        userRatingCount: 39,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 86,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 30,
            evidence:
              'Distributor resmi alat kesehatan habis pakai dan vitamin dengan izin distribusi aktif.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 23,
            evidence: 'Rating 4.8 dari 39 ulasan klinik dan apotek di Lampung.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 20,
            evidence: 'Tersedia nomor WhatsApp PIC, email resmi, dan website perusahaan.',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 13,
            evidence: 'Berlokasi di Kedaton, Bandar Lampung.',
          },
        ],
        executive_summary:
          'Distributor alat kesehatan bereputasi tinggi dengan kontak WA dan email resmi siap diajak kerja sama suplai apotek.',
        recommended_angle:
          'Ajukan kerja sama pengadaan alat kesehatan habis pakai dan suplemen rutin bulanan dengan termin 14-30 hari.',
        identified_problems: [
          'Membutuhkan mitra apotek ritel yang rutin menyerap produk alat kesehatan habis pakai (masker medis, perban, tensimeter, strip uji) di Bandar Lampung.',
          'Memerlukan mitra dengan jam operasional panjang agar penjualan ritel produk alkes bergerak cepat.',
        ],
        our_solutions: [
          'Apotek Sehat Lampung beroperasi Senin-Sabtu 08.00-21.00 WIB dengan permintaan konsisten alat kesehatan habis pakai dan vitamin.',
          'Siap melakukan pemesanan rutin terpadu dengan dokumen SIA/SIPA lengkap dan termin pembayaran jelas.',
        ],
        collaboration_value:
          'Memperkuat kanal penjualan ritel PT Nusantara Alkes Lampung sekaligus melengkapi lini alat kesehatan di Apotek Sehat Lampung.',
      },
      status: 'SHORTLISTED',
      is_custom: false,
    },
    {
      workspace_id: workspaceId,
      last_run_id: sampleRunId,
      place_id: 'sim_pbf_metro_06',
      company_name: 'CV Bintang Farma Distribusi',
      category: 'Pedagang Besar Farmasi',
      city: 'Metro',
      address: 'Jl. Jenderal Sudirman No. 45, Kota Metro, Lampung',
      contact_info_json: {
        phone: '0725-41980',
        office_phone: '0725-41980',
      },
      raw_place_data_json: {
        businessStatus: 'OPERATIONAL',
        rating: 4.5,
        userRatingCount: 22,
      },
      data_source: 'SIMULATED_FALLBACK',
      qualification_score: 81,
      rubric_evaluation_json: {
        passed_hard_filters: true,
        failed_filter_reason: null,
        score_threshold: 65,
        criteria_scores: [
          {
            criterion_id: 'c1',
            criterion_name: 'Kesesuaian Pabrik/PBF',
            max_weight: 35,
            awarded_score: 31,
            evidence: 'Pedagang Besar Farmasi aktif yang melayani apotek di wilayah Lampung dan Metro.',
          },
          {
            criterion_id: 'c2',
            criterion_name: 'Reputasi & Ulasan',
            max_weight: 25,
            awarded_score: 20,
            evidence: 'Rating 4.5 dari 22 ulasan mitra farmasi.',
          },
          {
            criterion_id: 'c3',
            criterion_name: 'Kelengkapan Kontak Resmi',
            max_weight: 25,
            awarded_score: 17,
            evidence: 'Tersedia telepon kabel kantor 0725-41980 (perlu verifikasi nomor WA/email).',
          },
          {
            criterion_id: 'c4',
            criterion_name: 'Wilayah Lampung',
            max_weight: 15,
            awarded_score: 13,
            evidence: 'Berlokasi di Kota Metro, Provinsi Lampung.',
          },
        ],
        executive_summary:
          'Distributor PBF regional Lampung yang aktif dengan jaringan pengiriman antarkota.',
        recommended_angle:
          'Tawarkan kerja sama suplai obat generik reguler untuk cabang apotek di Bandar Lampung.',
        identified_problems: [
          'Berbasis di Kota Metro sehingga membutuhkan mitra apotek bervolume konsisten di Bandar Lampung agar rute pengiriman antarkota semakin efisien.',
          'Belum mencantumkan nomor WhatsApp atau email pemesanan cepat di direktori publik.',
        ],
        our_solutions: [
          'Menyediakan konsolidasi PO rutin bulanan dalam satu jadwal pengiriman tetap ke Bandar Lampung.',
          'Administrasi pemesanan rapi dengan berkas legalitas SIA/SIPA dan NPWP siap diverifikasi.',
        ],
        collaboration_value:
          'Meningkatkan utilisasi armada kirim Metro-Bandar Lampung milik CV Bintang Farma sekaligus menambah pemasok cadangan obat generik bagi Apotek Sehat Lampung.',
      },
      status: 'SHORTLISTED',
      is_custom: false,
    },
  ];

  let leadUpsert = await supabase
    .from('leads')
    .upsert(sampleLeads, { onConflict: 'workspace_id,company_name,city' })
    .select('id, company_name, address, status');

  // Fallback kompatibel apabila constraint SHORTLISTED v2 belum dimigrasi di DB lokal.
  if (leadUpsert.error && leadUpsert.error.code === '23514') {
    const compatLeads = sampleLeads.map((item) =>
      item.status === 'SHORTLISTED' ? { ...item, status: 'QUALIFIED' } : item,
    );
    leadUpsert = await supabase
      .from('leads')
      .upsert(compatLeads, { onConflict: 'workspace_id,company_name,city' })
      .select('id, company_name, address, status');
  }

  if (leadUpsert.error || !leadUpsert.data) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mengisi data mitra contoh.');
  }

  const existingProposals = await supabase
    .from('proposals')
    .select('id, lead_id')
    .eq('workspace_id', workspaceId);

  if (existingProposals.error) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memeriksa dokumen contoh.');
  }

  const existingProposalByLead = new Set(
    (existingProposals.data ?? []).map((row) => String(row.lead_id)),
  );

  const tanggalSeed = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  for (const lead of leadUpsert.data) {
    const leadId = String(lead.id);
    const status = String(lead.status);
    if (
      status === 'DISQUALIFIED' ||
      status === 'SHORTLISTED' ||
      status === 'QUALIFIED' ||
      status === 'REJECTED_BY_USER' ||
      existingProposalByLead.has(leadId)
    ) {
      continue;
    }

    const isContacted = status === 'CONTACTED';

    const proposalPayload: Record<string, unknown> = isContacted
      ? {
          workspace_id: workspaceId,
          lead_id: leadId,
          doc_mode: 'AI_PDF' as const,
          template_variables_json: null,
          structured_content_json: {
            proposal_title: `Proposal Kemitraan Suplai Farmasi untuk ${lead.company_name}`,
            identified_gaps: [
              'Kebutuhan jadwal pengadaan rutin obat generik dan vitamin tanpa kekosongan stok.',
              'Perlunya kanal pemesanan B2B terjadwal dengan estimasi pengiriman transparan.',
            ],
            proposed_solutions: [
              'Kontrak suplai bulanan terjadwal dengan prioritas ketersediaan stok apotek.',
              'Koordinasi pesanan terstruktur langsung antara tim pengadaan Apotek Sehat Lampung dan PBF.',
            ],
            packages: [
              {
                tier: 'Basic',
                name: 'Suplai Rintisan Bulanan',
                price_idr: 2500000,
                deliverables: [
                  'Pengiriman terjadwal 2x per bulan',
                  'Daftar harga grosir obat generik esensial',
                ],
              },
              {
                tier: 'Pro',
                name: 'Kemitraan Stok Terpadu',
                price_idr: 6500000,
                deliverables: [
                  'Pengiriman mingguan prioritas wilayah Bandar Lampung',
                  'Termin pembayaran 30 hari dan laporan stok rutin',
                ],
              },
              {
                tier: 'Enterprise',
                name: 'Distribusi Penuh Multi-Cabang',
                price_idr: 15000000,
                deliverables: [
                  'Alokasi buffer stok khusus dan SLA pengiriman 24 jam',
                  'Dedicated account manager serta evaluasi kuartalan',
                ],
              },
            ],
            recommended_tier: 'Pro',
          },
          file_url: '/templates/profil_apotek_contoh.pdf',
          file_mime_type: 'application/pdf',
        }
      : {
          workspace_id: workspaceId,
          lead_id: leadId,
          doc_mode: 'FILLED_DOCX' as const,
          template_variables_json: {
            nama_mitra: String(lead.company_name),
            alamat_mitra: String(lead.address ?? 'Bandar Lampung'),
            alasan_kecocokan:
              'Reputasi distribusi PBF resmi 4.7 di Bandar Lampung dengan kontak kantor lengkap dan pengiriman tepat waktu.',
            tanggal: tanggalSeed,
            nama_pengirim: 'Apotek Sehat Lampung',
          },
          structured_content_json: null,
          file_url: '/templates/template_kerjasama_apotek.docx',
          file_mime_type: DOCX_MIME,
        };

    const proposalInsert = await supabase
      .from('proposals')
      .insert(proposalPayload)
      .select('id')
      .single();

    if (proposalInsert.error || !proposalInsert.data) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat proposal contoh.');
    }

    const sentAtIso = isContacted ? new Date().toISOString() : null;
    const outreachInsert = await supabase.from('outreach_queue').insert({
      workspace_id: workspaceId,
      lead_id: leadId,
      proposal_id: proposalInsert.data.id,
      channel: isContacted ? 'EMAIL' : 'WHATSAPP',
      subject: isContacted ? 'Penawaran Kerja Sama Suplai Apotek Sehat Lampung' : null,
      draft_message: isContacted
        ? `Yth. Tim ${lead.company_name},\n\nPerkenalkan kami dari Apotek Sehat Lampung. Melihat rekam jejak pengiriman rutin Anda ke apotek wilayah Bandar Lampung, kami tertarik menjajaki kerja sama pengadaan obat generik dan vitamin bulanan.\n\nProposal kerja sama resmi dapat ditinjau melalui tautan dokumen terlampir.\n\nHormat kami,\nBudi Santoso`
        : `Halo Tim ${lead.company_name}, kami dari Apotek Sehat Lampung melihat profil PBF Anda di Bandar Lampung sangat sesuai untuk kebutuhan pengadaan rutin apotek kami. Surat permohonan kerja sama resmi sudah kami siapkan pada dokumen terlampir. Apakah ada waktu diskusi singkat minggu ini?`,
      approval_status: isContacted ? 'SENT' : 'PENDING_APPROVAL',
      revision_count: 0,
      approved_by: isContacted ? 'Budi Santoso' : null,
      sent_at: sentAtIso,
      sandbox_payload_json: isContacted
        ? {
            sandboxStatus: 'DELIVERED_TO_SANDBOX',
            testEmailStatus: 'SKIPPED',
            whatsappPreviewUrl:
              'https://wa.me/62721778901?text=Yth.%20Tim%20PT%20Medika%20Lampung%20Sejahtera',
            dispatchedAt: sentAtIso,
          }
        : null,
    });

    if (outreachInsert.error) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat antrean outreach contoh.');
    }
  }

  // Seed opsional v2.0: 1 contoh riwayat chat & 1 contoh memori persona (dilewati bila tabel v2 belum dimigrasi).
  const contactedLead = leadUpsert.data.find((l) => String(l.status) === 'CONTACTED');
  if (contactedLead) {
    const existingChat = await supabase
      .from('chat_messages')
      .select('id')
      .eq('workspace_id', workspaceId)
      .limit(1);

    if (!existingChat.error && (existingChat.data?.length ?? 0) === 0) {
      await supabase.from('chat_messages').insert([
        {
          workspace_id: workspaceId,
          lead_id: String(contactedLead.id),
          customer_label: String(contactedLead.company_name),
          customer_whatsapp: '0813-7789-0100',
          direction: 'INBOUND',
          message_text:
            'Halo Apotek Sehat Lampung, terima kasih atas penawarannya. Untuk pemesanan bulanan apakah ada minimum order dan bagaimana kelengkapan izin SIA/SIPA-nya?',
          grounding_sources_json: [],
        },
        {
          workspace_id: workspaceId,
          lead_id: String(contactedLead.id),
          customer_label: String(contactedLead.company_name),
          customer_whatsapp: '0813-7789-0100',
          direction: 'OUTBOUND',
          message_text:
            'Halo Tim PT Medika Lampung Sejahtera, terima kasih atas responsnya. Izin SIA, SIPA aktif, dan NPWP kami sudah lengkap siap dilampirkan. Estimasi pengadaan kami di kisaran Rp 15-50 juta/bulan dengan termin 14-30 hari. Apakah memungkinkan kita jadwalkan telepon singkat besok pukul 10.00 WIB?',
          ai_suggested_text:
            'Selamat siang, kami informasikan bahwa izin apotek kami lengkap dan estimasi belanja Rp 15-50 juta/bulan.',
          was_edited_by_user: true,
          grounding_sources_json: ['Profil & Konteks Usaha', 'Fakta Legalitas SIA/SIPA'],
        },
      ]);
    }

    const existingPersona = await supabase
      .from('chat_persona_examples')
      .select('id')
      .eq('workspace_id', workspaceId)
      .limit(1);

    if (!existingPersona.error && (existingPersona.data?.length ?? 0) === 0) {
      await supabase.from('chat_persona_examples').insert({
        workspace_id: workspaceId,
        customer_message:
          'Untuk pemesanan bulanan apakah ada minimum order dan bagaimana kelengkapan izin SIA/SIPA-nya?',
        ai_draft:
          'Selamat siang, kami informasikan bahwa izin apotek kami lengkap dan estimasi belanja Rp 15-50 juta/bulan.',
        user_final_reply:
          'Halo Tim PT Medika Lampung Sejahtera, terima kasih atas responsnya. Izin SIA, SIPA aktif, dan NPWP kami sudah lengkap siap dilampirkan. Estimasi pengadaan kami di kisaran Rp 15-50 juta/bulan dengan termin 14-30 hari. Apakah memungkinkan kita jadwalkan telepon singkat besok pukul 10.00 WIB?',
        learned_style_note:
          'Sapa nama tim mitra dengan hangat, jawab berbasis fakta izin & anggaran, akhiri dengan ajakan jadwal telepon spesifik.',
        is_active: true,
      });
    }
  }

  return {
    seededLeads: leadUpsert.data.length,
    sampleRunId,
  };
}
