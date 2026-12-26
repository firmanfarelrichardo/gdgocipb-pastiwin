import { randomUUID } from 'node:crypto';
import {
  AiProposalContentSchema,
  DEFAULT_AI_PROPOSAL_PRICE_RANGES,
  FilledDocxVariablesSchema,
  SseAgentEventSchema,
  type AiProposalContent,
  type DocMode,
  type PartnerAudit,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { requireSupabaseAdmin } from '../config/supabase.js';
import {
  buildBusinessContextBlock,
  normalizeBusinessContext,
} from '../lib/businessContextPrompt.js';
import {
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
  extractDocxPlaceholders,
  extractPdfText,
  loadDefaultTemplateForMode,
  renderFilledDocx,
  renderProposalPdfBuffer,
} from '../lib/docProcessor.js';
import {
  generateStructuredJson,
  type LlmRouterRuntimeConfig,
  type TokenUsage,
} from '../lib/llmRouter.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import type { LeadRecord, ProposalRecord } from './pipeline.js';

// System prompt statis untuk memaksimalkan Prefix Caching (AGENT_SPEC.md Bagian 4C).
export const DOCUMENT_AGENT_SYSTEM_PROMPT = `Anda adalah B2B Document & Proposal Specialist pada TemuinRekan.
Tugas Anda menyiapkan isi dokumen kerja sama yang personal untuk mitra B2B yang telah lolos kualifikasi berdasarkan profil bisnis pengirim, hasil audit mitra, dan tujuan kerja sama pengguna.
ATURAN MUTLAK:
1. Jika mode adalah FILLED_DOCX: isi seluruh key pada daftar placeholder template dengan nilai yang akurat, formal, berbahasa Indonesia baku, dan relevan dengan profil mitra target. Jangan biarkan ada placeholder kosong.
2. Jika mode adalah AI_PDF: susun temuan celah/kebutuhan bisnis berdasarkan bukti audit, tawarkan 3 tingkatan paket (Basic, Pro, Enterprise) yang nilainya berada di dalam rentang harga yang diizinkan pada instruksi, dan pilih satu "recommended_tier".
3. Keluarkan HANYA objek JSON valid sesuai skema.`;

export interface UploadedDocumentRecord {
  id: string;
  workspace_id: string;
  file_name: string;
  doc_type: 'UPLOADED_PDF' | 'FILLED_DOCX';
  storage_path: string;
  file_url: string;
  detected_placeholders_json: string[];
  extracted_text: string | null;
}

export interface DocumentAgentStore {
  getUploadedDocument: (
    workspaceId: string,
    uploadedDocId: string,
  ) => Promise<UploadedDocumentRecord | null>;
  downloadUploadedTemplate: (storagePath: string) => Promise<Buffer>;
  uploadGeneratedDocument: (input: {
    storagePath: string;
    buffer: Buffer;
    contentType: string;
  }) => Promise<string>;
  insertProposal: (payload: {
    id: string;
    workspace_id: string;
    lead_id: string;
    doc_mode: DocMode;
    template_variables_json: Record<string, unknown> | null;
    structured_content_json: Record<string, unknown> | null;
    file_url: string;
    file_mime_type: string;
  }) => Promise<ProposalRecord>;
}

export interface DocumentAgentDeps {
  store: DocumentAgentStore;
  generateJson: typeof generateStructuredJson;
  loadDefaultTemplate: typeof loadDefaultTemplateForMode;
  renderDocx: typeof renderFilledDocx;
  renderPdf: typeof renderProposalPdfBuffer;
  extractPlaceholders: typeof extractDocxPlaceholders;
  extractPdfSummary: typeof extractPdfText;
}

export interface RunDocumentAgentParams {
  workspace: WorkspaceRecord;
  lead: LeadRecord;
  audit: PartnerAudit;
  goalPrompt: string;
  docMode: DocMode;
  uploadedDocId?: string;
  llmConfig?: LlmRouterRuntimeConfig;
}

function createSupabaseDocumentAgentStore(): DocumentAgentStore {
  return {
    async getUploadedDocument(workspaceId, uploadedDocId) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('uploaded_documents')
        .select('*')
        .eq('id', uploadedDocId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        id: String(data.id),
        workspace_id: String(data.workspace_id),
        file_name: String(data.file_name),
        doc_type: data.doc_type as 'UPLOADED_PDF' | 'FILLED_DOCX',
        storage_path: String(data.storage_path),
        file_url: String(data.file_url),
        detected_placeholders_json: Array.isArray(data.detected_placeholders_json)
          ? data.detected_placeholders_json.map(String)
          : [],
        extracted_text: typeof data.extracted_text === 'string' ? data.extracted_text : null,
      };
    },
    async downloadUploadedTemplate(storagePath) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase.storage
        .from('uploaded-templates')
        .download(storagePath);

      if (error || !data) {
        throw new Error(`Gagal mengunduh template unggahan (${storagePath}): ${error?.message ?? 'unknown'}`);
      }
      const arrayBuf = await data.arrayBuffer();
      return Buffer.from(arrayBuf);
    },
    async uploadGeneratedDocument({ storagePath, buffer, contentType }) {
      const supabase = requireSupabaseAdmin();
      const uploadRes = await supabase.storage
        .from('generated-documents')
        .upload(storagePath, buffer, { contentType, upsert: true });

      if (uploadRes.error) {
        throw new Error(`Gagal mengunggah dokumen hasil: ${uploadRes.error.message}`);
      }

      const publicRes = supabase.storage
        .from('generated-documents')
        .getPublicUrl(storagePath);

      return publicRes.data.publicUrl;
    },
    async insertProposal(payload) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('proposals')
        .insert(payload)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(`Gagal menyimpan proposal: ${error?.message ?? 'unknown'}`);
      }
      return data as ProposalRecord;
    },
  };
}

function buildFallbackVariableValue(
  key: string,
  workspace: WorkspaceRecord,
  lead: LeadRecord,
  audit: PartnerAudit,
): string {
  const normalized = key.toLowerCase();
  const todayId = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  if (normalized.includes('mitra') || normalized.includes('perusahaan') || normalized.includes('company')) {
    if (normalized.includes('alamat') || normalized.includes('address')) {
      return lead.address || lead.city;
    }
    return lead.company_name;
  }
  if (normalized.includes('alamat') || normalized.includes('address')) {
    return lead.address || lead.city;
  }
  if (normalized.includes('kota') || normalized.includes('city')) {
    return lead.city;
  }
  if (normalized.includes('alasan') || normalized.includes('kecocokan') || normalized.includes('ringkasan')) {
    return audit.executive_summary;
  }
  if (normalized.includes('tanggal') || normalized.includes('date')) {
    return todayId;
  }
  if (normalized.includes('pemilik') || normalized.includes('owner') || normalized.includes('pic')) {
    return workspace.owner_name;
  }
  if (normalized.includes('kontak') || normalized.includes('contact')) {
    return workspace.contact_info;
  }
  if (normalized.includes('pengirim') || normalized.includes('sender') || normalized.includes('bisnis')) {
    return workspace.business_name;
  }
  return audit.recommended_angle;
}

function makeDocReadyEvent(params: {
  lead: LeadRecord;
  proposal: ProposalRecord;
  docMode: DocMode;
}): SseAgentEvent {
  return SseAgentEventSchema.parse({
    type: 'DOC_READY',
    timestamp: new Date().toISOString(),
    agent: 'Document & Proposal Agent',
    tool: 'prepare_cooperation_doc',
    status: 'done',
    payload: {
      leadId: params.lead.id,
      companyName: params.lead.company_name,
      proposalId: params.proposal.id,
      docMode: params.docMode,
      fileUrl: params.proposal.file_url,
    },
  });
}

export async function runDocumentAgent(
  params: RunDocumentAgentParams,
  emit: (event: SseAgentEvent) => void,
  customDeps: Partial<DocumentAgentDeps> = {},
): Promise<{ proposal: ProposalRecord; usage: TokenUsage }> {
  const deps: DocumentAgentDeps = {
    store: customDeps.store ?? createSupabaseDocumentAgentStore(),
    generateJson: customDeps.generateJson ?? generateStructuredJson,
    loadDefaultTemplate: customDeps.loadDefaultTemplate ?? loadDefaultTemplateForMode,
    renderDocx: customDeps.renderDocx ?? renderFilledDocx,
    renderPdf: customDeps.renderPdf ?? renderProposalPdfBuffer,
    extractPlaceholders: customDeps.extractPlaceholders ?? extractDocxPlaceholders,
    extractPdfSummary: customDeps.extractPdfSummary ?? extractPdfText,
  };

  const proposalId = randomUUID();

  // MODE 1: UPLOADED_PDF (Tier 0 — 0 LLM call, Rp 0)
  if (params.docMode === 'UPLOADED_PDF') {
    let fileUrl = '/templates/profil_apotek_contoh.pdf';
    let extractedText: string | null = null;

    if (params.uploadedDocId) {
      const uploaded = await deps.store.getUploadedDocument(
        params.workspace.id,
        params.uploadedDocId,
      );
      if (uploaded) {
        fileUrl = uploaded.file_url;
        extractedText = uploaded.extracted_text;
      }
    }

    if (!extractedText && fileUrl === '/templates/profil_apotek_contoh.pdf') {
      try {
        const bundled = await deps.loadDefaultTemplate('UPLOADED_PDF');
        extractedText = await deps.extractPdfSummary(bundled.buffer, 2000);
      } catch {
        extractedText = null;
      }
    }

    const proposal = await deps.store.insertProposal({
      id: proposalId,
      workspace_id: params.workspace.id,
      lead_id: params.lead.id,
      doc_mode: 'UPLOADED_PDF',
      template_variables_json: null,
      structured_content_json: extractedText ? { extracted_text: extractedText } : null,
      file_url: fileUrl,
      file_mime_type: PDF_MIME_TYPE,
    });

    emit(makeDocReadyEvent({ lead: params.lead, proposal, docMode: 'UPLOADED_PDF' }));

    return {
      proposal,
      usage: { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 },
    };
  }

  // MODE 2: FILLED_DOCX (Auto-Fill template .docx per mitra via docxtemplater)
  if (params.docMode === 'FILLED_DOCX') {
    let templateBuffer: Buffer;
    let placeholders: string[] = [];

    const uploaded = params.uploadedDocId
      ? await deps.store.getUploadedDocument(params.workspace.id, params.uploadedDocId)
      : null;

    if (uploaded && uploaded.doc_type === 'FILLED_DOCX') {
      templateBuffer = await deps.store.downloadUploadedTemplate(uploaded.storage_path);
      placeholders =
        uploaded.detected_placeholders_json.length > 0
          ? uploaded.detected_placeholders_json
          : deps.extractPlaceholders(templateBuffer);
    } else {
      const bundled = await deps.loadDefaultTemplate('FILLED_DOCX');
      templateBuffer = bundled.buffer;
      placeholders = deps.extractPlaceholders(templateBuffer);
    }

    const finalVariables: Record<string, string> = {};
    let usage: TokenUsage = { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 };

    if (placeholders.length > 0) {
      const todayId = new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

      const businessContextBlock = buildBusinessContextBlock(params.workspace);
      const userPrompt = [
        'MODE: FILLED_DOCX',
        `Tanggal hari ini: ${todayId}`,
        `Tujuan kerja sama pengguna: ${params.goalPrompt}`,
        businessContextBlock,
        `Profil Mitra Target: ${JSON.stringify({
          company_name: params.lead.company_name,
          category: params.lead.category,
          city: params.lead.city,
          address: params.lead.address,
          qualification_score: params.lead.qualification_score,
          pic_name:
            typeof params.lead.contact_info_json?.pic_name === 'string'
              ? params.lead.contact_info_json.pic_name
              : undefined,
        })}`,
        `Ringkasan Audit Mitra: ${params.audit.executive_summary}`,
        `Sudut Penawaran: ${params.audit.recommended_angle}`,
        `Bukti Audit Kriteria: ${JSON.stringify(params.audit.criteria_scores)}`,
        'INSTRUKSI KHUSUS: Isi seluruh variabel template dengan menggabungkan fakta nyata perusahaan pengirim (KONTEKS PERUSAHAAN PENGIRIM) dan hasil riset mitra target di atas. Jangan mengarang klaim di luar fakta pengirim.',
        `Daftar placeholder yang WAJIB diisi semuanya (gunakan nama key persis sama): ${JSON.stringify(placeholders)}`,
        'Kembalikan JSON dengan format { "variables": { "<key>": "<nilai non-kosong>" } }.',
      ].join('\n');

      const llmRes = await deps.generateJson({
        workspace: params.workspace,
        tier: 'REASONING',
        systemPrompt: DOCUMENT_AGENT_SYSTEM_PROMPT,
        userPrompt,
        schema: FilledDocxVariablesSchema,
        config: params.llmConfig,
      });

      usage = {
        promptTokens: llmRes.promptTokens,
        completionTokens: llmRes.completionTokens,
        estimatedCostIdr: llmRes.estimatedCostIdr,
      };

      for (const key of placeholders) {
        const llmVal = llmRes.data.variables[key]?.trim();
        finalVariables[key] =
          llmVal && !/\{\{.*\}\}/.test(llmVal)
            ? llmVal
            : buildFallbackVariableValue(key, params.workspace, params.lead, params.audit);
      }
    }

    const filledBuffer = deps.renderDocx(templateBuffer, finalVariables);
    const storagePath = `${params.workspace.id}/${proposalId}.docx`;
    const fileUrl = await deps.store.uploadGeneratedDocument({
      storagePath,
      buffer: filledBuffer,
      contentType: DOCX_MIME_TYPE,
    });

    const proposal = await deps.store.insertProposal({
      id: proposalId,
      workspace_id: params.workspace.id,
      lead_id: params.lead.id,
      doc_mode: 'FILLED_DOCX',
      template_variables_json: finalVariables,
      structured_content_json: null,
      file_url: fileUrl,
      file_mime_type: DOCX_MIME_TYPE,
    });

    emit(makeDocReadyEvent({ lead: params.lead, proposal, docMode: 'FILLED_DOCX' }));

    return { proposal, usage };
  }

  // MODE 3: AI_PDF (Generate Proposal PDF resmi bergaya korporat dari nol)
  const priceRanges = DEFAULT_AI_PROPOSAL_PRICE_RANGES;
  const businessContextBlock = buildBusinessContextBlock(params.workspace);
  const businessCtx = normalizeBusinessContext(params.workspace.business_context_json);
  const partnerPic =
    typeof params.lead.contact_info_json?.pic_name === 'string' &&
    params.lead.contact_info_json.pic_name.trim().length > 0
      ? params.lead.contact_info_json.pic_name.trim()
      : null;

  const userPrompt = [
    'MODE: AI_PDF',
    `Tujuan kerja sama pengguna: ${params.goalPrompt}`,
    businessContextBlock,
    `Profil Mitra Target: ${JSON.stringify({
      company_name: params.lead.company_name,
      category: params.lead.category,
      city: params.lead.city,
      address: params.lead.address,
      pic_name: partnerPic,
    })}`,
    `Catatan Riset Internal tentang Mitra (gunakan sebagai wawasan bisnis, JANGAN pernah menyebut kata "skor audit", "poin rubrik", "AI", atau angka skor di dalam isi proposal): ${params.audit.executive_summary}`,
    `Sudut Penawaran: ${params.audit.recommended_angle}`,
    `Rentang harga paket default (gunakan kecuali konteks bisnis atau pengguna menyebut anggaran lain): Basic Rp ${priceRanges.Basic.minIdr.toLocaleString('id-ID')} - Rp ${priceRanges.Basic.maxIdr.toLocaleString('id-ID')}, Pro Rp ${priceRanges.Pro.minIdr.toLocaleString('id-ID')} - Rp ${priceRanges.Pro.maxIdr.toLocaleString('id-ID')}, Enterprise Rp ${priceRanges.Enterprise.minIdr.toLocaleString('id-ID')} - Rp ${priceRanges.Enterprise.maxIdr.toLocaleString('id-ID')}.`,
    'Tulis proposal kerja sama B2B resmi berbahasa Indonesia baku yang konkret, natural, dan siap dikirim langsung ke pimpinan mitra (bukan teks generik).',
    'WAJIB kembalikan HANYA objek JSON dengan nama key PERSIS seperti struktur berikut (jangan ganti nama key):',
    JSON.stringify({
      proposal_title: 'Proposal Kerja Sama <Spesifik> untuk <Nama Mitra>',
      executive_summary: '1 paragraf pembuka resmi (3-4 kalimat) mengenai tujuan kemitraan & nilai bersama.',
      understanding_of_need: '1 paragraf pemahaman kebutuhan operasional mitra secara sopan & profesional tanpa menyebut skor audit.',
      solution_overview: '1 paragraf ringkasan pendekatan kerja sama dari perusahaan pengirim.',
      identified_gaps: ['kebutuhan operasional 1', 'kebutuhan operasional 2'],
      proposed_solutions: ['solusi konkret 1', 'solusi konkret 2'],
      feature_benefits: [
        { feature: 'Layanan/Fokus 1', benefit: 'Manfaat terukur bagi mitra 1' },
        { feature: 'Layanan/Fokus 2', benefit: 'Manfaat terukur bagi mitra 2' },
        { feature: 'Layanan/Fokus 3', benefit: 'Manfaat terukur bagi mitra 3' },
      ],
      packages: [
        { tier: 'Basic', name: 'nama paket', price_idr: 2500000, deliverables: ['deliverable 1', 'deliverable 2'] },
        { tier: 'Pro', name: 'nama paket', price_idr: 6000000, deliverables: ['deliverable 1', 'deliverable 2'] },
        { tier: 'Enterprise', name: 'nama paket', price_idr: 15000000, deliverables: ['deliverable 1', 'deliverable 2'] },
      ],
      recommended_tier: 'Pro',
      proposed_schedule: [
        { phase: 'Tahap 1: Penyelarasan', timeline: 'Minggu 1', deliverable: 'output tahap 1' },
        { phase: 'Tahap 2: Implementasi', timeline: 'Minggu 2 - 3', deliverable: 'output tahap 2' },
        { phase: 'Tahap 3: Evaluasi & Rutin', timeline: 'Minggu 4+', deliverable: 'output tahap 3' },
      ],
      terms_and_conditions: ['Ketentuan 1 yang relevan dengan konteks usaha pengirim', 'Ketentuan 2'],
      closing_statement: '1 paragraf penutup sopan dengan ajakan diskusi singkat & kontak pengirim.',
    }),
    'ATURAN KETAT: array "packages" WAJIB berisi tepat 3 objek, "tier" dan "recommended_tier" WAJIB persis salah satu dari "Basic", "Pro", atau "Enterprise" (jangan tambah kata lain), "price_idr" berupa angka bulat positif (bukan string), "identified_gaps" 2-4 poin, "proposed_solutions" 2-4 poin, "feature_benefits" 3-4 item, "proposed_schedule" 3 tahap, "terms_and_conditions" 2-4 poin, dan seluruh isi WAJIB selaras dengan KONTEKS PERUSAHAAN PENGIRIM.',
  ].join('\n');

  const llmRes = await deps.generateJson({
    workspace: params.workspace,
    tier: 'REASONING',
    systemPrompt: DOCUMENT_AGENT_SYSTEM_PROMPT,
    userPrompt,
    schema: AiProposalContentSchema,
    config: params.llmConfig,
  });

  const content: AiProposalContent = llmRes.data;
  const pdfBuffer = await deps.renderPdf({
    sender: {
      businessName: params.workspace.business_name,
      businessType: params.workspace.business_type,
      ownerName: params.workspace.owner_name,
      contactInfo: params.workspace.contact_info,
      operatingRegion: businessCtx.operating_region || null,
      logoDataUrl: businessCtx.company_logo_data_url ?? null,
    },
    partner: {
      companyName: params.lead.company_name,
      category: params.lead.category,
      city: params.lead.city,
      address: params.lead.address,
      picName: partnerPic,
      qualificationScore: params.lead.qualification_score,
    },
    content,
  });

  const storagePath = `${params.workspace.id}/${proposalId}.pdf`;
  const fileUrl = await deps.store.uploadGeneratedDocument({
    storagePath,
    buffer: pdfBuffer,
    contentType: PDF_MIME_TYPE,
  });

  const proposal = await deps.store.insertProposal({
    id: proposalId,
    workspace_id: params.workspace.id,
    lead_id: params.lead.id,
    doc_mode: 'AI_PDF',
    template_variables_json: null,
    structured_content_json: content as unknown as Record<string, unknown>,
    file_url: fileUrl,
    file_mime_type: PDF_MIME_TYPE,
  });

  emit(makeDocReadyEvent({ lead: params.lead, proposal, docMode: 'AI_PDF' }));

  return {
    proposal,
    usage: {
      promptTokens: llmRes.promptTokens,
      completionTokens: llmRes.completionTokens,
      estimatedCostIdr: llmRes.estimatedCostIdr,
    },
  };
}
