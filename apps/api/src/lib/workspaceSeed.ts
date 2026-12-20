import { requireSupabaseAdmin } from '../config/supabase.js';
import { AppError } from './errors.js';

export interface SeedWorkspaceResult {
  seededLeads: number;
  sampleRunId: string;
}

// shortcut: fallback seed inside apps/api until Dev 3 merges supabase/seed.ts (D3-01); swap import once D3-01 lands.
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
    const runInsert = await supabase
      .from('agent_runs')
      .insert({
        workspace_id: workspaceId,
        goal_prompt:
          'Cari 5 pabrik obat atau PBF resmi yang aktif di Lampung, rating minimal 4.0, dan memiliki kontak kantor untuk kerja sama suplai apotek.',
        dynamic_rubric_json: {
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
        },
        score_threshold: 65,
        doc_mode: 'FILLED_DOCX',
        subtasks_json: [
          'Susun Dynamic Qualification Rubric',
          'Cari kandidat pabrik/PBF Lampung',
          'Evaluasi bukti kelayakan tiap mitra',
          'Antrekan draf penawaran ke Batch Approval Gate',
        ],
        tool_trace_json: [
          {
            type: 'RUBRIC_CREATED',
            timestamp: new Date().toISOString(),
            agent: 'Mini CEO Orchestrator',
            payload: { criteriaCount: 4, totalWeight: 100 },
          },
          {
            type: 'TOOL_CALL',
            timestamp: new Date().toISOString(),
            agent: 'Prospect & Auditor Agent',
            tool: 'search_business_directory',
            status: 'done',
            payload: { found: 3, dataSource: 'SIMULATED_FALLBACK' },
          },
          {
            type: 'COMPLETE',
            timestamp: new Date().toISOString(),
            payload: {
              status: 'COMPLETED',
              qualifiedCount: 2,
              disqualifiedCount: 1,
              estimatedCostIdr: 185.5,
            },
          },
        ],
        token_usage_json: { promptTokens: 1820, completionTokens: 640 },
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
        executive_summary:
          'Distributor PBF resmi di Bandar Lampung dengan reputasi ulasan 4.7 dan kontak kantor lengkap.',
        recommended_angle: 'Tawarkan kerja sama pengadaan rutin bulanan untuk Apotek Sehat Lampung.',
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
        executive_summary:
          'PBF aktif wilayah Lampung dengan pengiriman rutin ke apotek mitra dan layanan responsif.',
        recommended_angle: 'Tekankan kebutuhan stok obat generik dan vitamin secara terjadwal.',
      },
      status: 'CONTACTED',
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
        executive_summary:
          'Merupakan apotek ritel eceran, bukan pabrik farmasi maupun distributor PBF.',
        recommended_angle: 'Tidak direkomendasikan untuk kerja sama pemasok grosir.',
      },
      status: 'DISQUALIFIED',
      is_custom: false,
    },
  ];

  const leadUpsert = await supabase
    .from('leads')
    .upsert(sampleLeads, { onConflict: 'workspace_id,company_name,city' })
    .select('id, company_name, status');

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

  for (const lead of leadUpsert.data) {
    const leadId = String(lead.id);
    const status = String(lead.status);
    if (status === 'DISQUALIFIED' || existingProposalByLead.has(leadId)) {
      continue;
    }

    const proposalInsert = await supabase
      .from('proposals')
      .insert({
        workspace_id: workspaceId,
        lead_id: leadId,
        doc_mode: 'FILLED_DOCX',
        template_variables_json: {
          nama_mitra: lead.company_name,
          kota: 'Bandar Lampung',
          nama_pengirim: 'Apotek Sehat Lampung',
        },
        file_url: `https://temuinrekan.example/templates/${workspaceId}/${leadId}.docx`,
        file_mime_type:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      .select('id')
      .single();

    if (proposalInsert.error || !proposalInsert.data) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat proposal contoh.');
    }

    const isContacted = status === 'CONTACTED';
    const outreachInsert = await supabase.from('outreach_queue').insert({
      workspace_id: workspaceId,
      lead_id: leadId,
      proposal_id: proposalInsert.data.id,
      channel: isContacted ? 'EMAIL' : 'WHATSAPP',
      subject: isContacted ? 'Penawaran Kerja Sama Suplai Apotek Sehat Lampung' : null,
      draft_message: isContacted
        ? `Yth. Tim ${lead.company_name}, kami dari Apotek Sehat Lampung tertarik menjajaki kerja sama pengadaan obat rutin bulanan. Lampiran surat kerja sama telah kami sertakan.`
        : `Halo Tim ${lead.company_name}, kami dari Apotek Sehat Lampung ingin mengajukan kerja sama suplai farmasi rutin untuk wilayah Bandar Lampung. Surat permohonan resmi terlampir.`,
      approval_status: isContacted ? 'SENT' : 'PENDING_APPROVAL',
      revision_count: 0,
      sent_at: isContacted ? new Date().toISOString() : null,
      sandbox_payload_json: isContacted
        ? { sandboxStatus: 'DELIVERED_TO_SANDBOX', testEmailStatus: 'SKIPPED' }
        : null,
    });

    if (outreachInsert.error) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat antrean outreach contoh.');
    }
  }

  return {
    seededLeads: leadUpsert.data.length,
    sampleRunId,
  };
}

