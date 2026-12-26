import {
  MAX_OUTREACH_REVISIONS,
  OutreachDraftSchema,
  SseAgentEventSchema,
  type OutreachChannel,
  type PartnerAudit,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { env } from '../config/env.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import { buildBusinessContextBlock } from '../lib/businessContextPrompt.js';
import { AppError } from '../lib/errors.js';
import {
  generateStructuredJson,
  type LlmRouterRuntimeConfig,
  type TokenUsage,
} from '../lib/llmRouter.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import type { LeadRecord, OutreachRecord, ProposalRecord } from './pipeline.js';

// System prompt statis untuk memaksimalkan Prefix Caching (AGENT_SPEC.md Bagian 4D).
export const OUTREACH_AGENT_SYSTEM_PROMPT = `Anda adalah B2B Outreach Copywriter pada TemuinRekan.
Tugas Anda menulis pesan pembuka penawaran kerja sama B2B dari bisnis pengirim kepada calon mitra yang telah lolos kualifikasi.
ATURAN MUTLAK:
1. Gunakan Bahasa Indonesia yang profesional, hangat, sopan, dan tidak terkesan seperti spam massal.
2. Sebutkan secara spesifik 1 alasan relevan mengapa mitra tersebut dipilih berdasarkan hasil audit, dan referensikan dokumen kerja sama/proposal yang dilampirkan.
3. Jika kanal adalah WHATSAPP: maksimal 80 kata, gunakan paragraf pendek yang nyaman dibaca di ponsel, dan set "subject": null.
4. Jika kanal adalah EMAIL: sertakan "subject" yang ringkas dan profesional, maksimal 160 kata pada "message_body".
5. Jangan menyisipkan URL palsu; placeholder tautan dokumen akan disuntikkan oleh sistem backend secara otomatis.
6. Jika terdapat catatan penolakan ("rejection_note") dari pengguna, perbaiki draf sebelumnya sesuai seluruh poin koreksi pengguna.
7. Keluarkan HANYA objek JSON valid sesuai skema.`;

export interface OutreachAgentStore {
  insertOutreach: (payload: {
    workspace_id: string;
    lead_id: string;
    proposal_id: string;
    channel: OutreachChannel;
    subject: string | null;
    draft_message: string;
    approval_status: 'PENDING_APPROVAL';
    revision_count: 0;
  }) => Promise<OutreachRecord>;
}

export interface OutreachAgentDeps {
  store: OutreachAgentStore;
  generateJson: typeof generateStructuredJson;
  apiPublicBaseUrl?: string;
}

export interface RunOutreachAgentParams {
  workspace: WorkspaceRecord;
  lead: LeadRecord;
  audit: PartnerAudit;
  proposal: ProposalRecord;
  channel: OutreachChannel;
  docSummaryText?: string | null;
  llmConfig?: LlmRouterRuntimeConfig;
}

export interface ReviseOutreachDraftParams {
  workspace: WorkspaceRecord;
  channel: OutreachChannel;
  companyName: string;
  city: string;
  proposalId: string;
  proposalFileUrl: string;
  previousDraft: string;
  previousSubject: string | null;
  rejectionNote: string;
  currentRevisionCount: number;
  llmConfig?: LlmRouterRuntimeConfig;
}

function createSupabaseOutreachStore(): OutreachAgentStore {
  return {
    async insertOutreach(payload) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('outreach_queue')
        .insert(payload)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(`Gagal mengantrekan draf outreach: ${error?.message ?? 'unknown'}`);
      }
      return data as OutreachRecord;
    },
  };
}

/**
 * Menghasilkan URL dokumen resmi yang valid untuk disuntikkan secara deterministik ke draf outreach.
 * Menggunakan public Storage URL jika sudah publik, atau fallback ke GET /api/proposals/:id/file?workspaceId=.
 */
export function buildOfficialProposalLink(
  proposal: Pick<ProposalRecord, 'id' | 'file_url'>,
  workspaceId: string,
  apiBaseUrl?: string,
): string {
  const fileUrl = proposal.file_url.trim();
  if (
    /^https?:\/\//i.test(fileUrl) &&
    !fileUrl.includes('/uploaded-templates/') &&
    !fileUrl.includes('temuinrekan.example')
  ) {
    return fileUrl;
  }

  const base = (apiBaseUrl ?? `http://localhost:${env.PORT}`).replace(/\/$/, '');
  return `${base}/api/proposals/${proposal.id}/file?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/**
 * Menyuntikkan tautan dokumen resmi secara deterministik di akhir pesan tanpa menduplikasi tautan.
 */
export function injectDeterministicDocumentLink(
  messageBody: string,
  documentUrl: string,
): string {
  const cleaned = messageBody
    .replace(/\n*Dokumen kerja sama(?:\s+dapat ditinjau di)?:\s*\S+\s*$/i, '')
    .trim();

  if (cleaned.includes(documentUrl)) {
    return cleaned;
  }

  return `${cleaned}\n\nDokumen kerja sama dapat ditinjau di: ${documentUrl}`;
}

function resolveDocContextSummary(
  proposal: ProposalRecord,
  explicitSummary?: string | null,
): string {
  if (explicitSummary && explicitSummary.trim().length > 0) {
    return explicitSummary.trim().slice(0, 600);
  }
  if (proposal.doc_mode === 'UPLOADED_PDF') {
    const extracted = proposal.structured_content_json?.extracted_text;
    if (typeof extracted === 'string' && extracted.trim().length > 0) {
      return extracted.trim().slice(0, 600);
    }
    return 'Lampiran PDF profil perusahaan dan penawaran kerja sama.';
  }
  if (proposal.doc_mode === 'FILLED_DOCX' && proposal.template_variables_json) {
    return `Surat kerja sama resmi (.docx) terisi otomatis: ${JSON.stringify(proposal.template_variables_json).slice(0, 500)}`;
  }
  if (proposal.doc_mode === 'AI_PDF' && proposal.structured_content_json) {
    const title = proposal.structured_content_json.proposal_title;
    const rec = proposal.structured_content_json.recommended_tier;
    return `Proposal PDF personal "${String(title ?? 'Penawaran Kerja Sama')}" (paket rekomendasi: ${String(rec ?? 'Pro')}).`;
  }
  return 'Dokumen kerja sama B2B resmi terlampir.';
}

export async function runOutreachAgent(
  params: RunOutreachAgentParams,
  emit: (event: SseAgentEvent) => void,
  customDeps: Partial<OutreachAgentDeps> = {},
): Promise<{ outreach: OutreachRecord; usage: TokenUsage }> {
  const deps: OutreachAgentDeps = {
    store: customDeps.store ?? createSupabaseOutreachStore(),
    generateJson: customDeps.generateJson ?? generateStructuredJson,
    apiPublicBaseUrl: customDeps.apiPublicBaseUrl,
  };

  const docSummary = resolveDocContextSummary(params.proposal, params.docSummaryText);
  const businessContextBlock = buildBusinessContextBlock(params.workspace);
  const picName =
    typeof params.lead.contact_info_json?.pic_name === 'string' &&
    params.lead.contact_info_json.pic_name.trim().length > 0
      ? params.lead.contact_info_json.pic_name.trim()
      : null;

  const userPrompt = [
    `KANAL: ${params.channel}`,
    businessContextBlock,
    `Calon Mitra: ${params.lead.company_name} (${params.lead.category}, ${params.lead.city})${picName ? ` | PIC: ${picName}` : ''}`,
    `Skor Audit: ${params.lead.qualification_score}/100`,
    `Ringkasan Audit: ${params.audit.executive_summary}`,
    `Sudut Penawaran: ${params.audit.recommended_angle}`,
    `Ringkasan Dokumen (${params.proposal.doc_mode}): ${docSummary}`,
    params.channel === 'WHATSAPP'
      ? 'Aturan kanal: WHATSAPP maksimal 80 kata, ikuti Gaya Komunikasi Bawaan pengirim, subject HARUS null, tanpa URL palsu. Format JSON wajib: {"subject": null, "message_body": "..."}'
      : 'Aturan kanal: EMAIL maksimal 160 kata, ikuti Gaya Komunikasi Bawaan pengirim, wajib sertakan subject singkat profesional, tanpa URL palsu. Format JSON wajib: {"subject": "...", "message_body": "..."}',
  ].join('\n');

  const llmRes = await deps.generateJson({
    workspace: params.workspace,
    tier: 'FAST',
    systemPrompt: OUTREACH_AGENT_SYSTEM_PROMPT,
    userPrompt,
    schema: OutreachDraftSchema,
    config: params.llmConfig,
  });

  const officialDocUrl = buildOfficialProposalLink(
    params.proposal,
    params.workspace.id,
    deps.apiPublicBaseUrl,
  );
  const finalMessage = injectDeterministicDocumentLink(llmRes.data.message_body, officialDocUrl);
  const subject =
    params.channel === 'EMAIL'
      ? llmRes.data.subject?.trim() ||
        `Penawaran Kerja Sama B2B - ${params.workspace.business_name}`
      : null;

  // FR-03 Hard Lock: status WAJIB PENDING_APPROVAL, tidak pernah langsung SENT.
  const outreach = await deps.store.insertOutreach({
    workspace_id: params.workspace.id,
    lead_id: params.lead.id,
    proposal_id: params.proposal.id,
    channel: params.channel,
    subject,
    draft_message: finalMessage,
    approval_status: 'PENDING_APPROVAL',
    revision_count: 0,
  });

  emit(
    SseAgentEventSchema.parse({
      type: 'DRAFT_STAGED',
      timestamp: new Date().toISOString(),
      agent: 'Outreach & Reviser Agent',
      tool: 'stage_outreach_draft',
      status: 'done',
      payload: {
        leadId: params.lead.id,
        companyName: params.lead.company_name,
        outreachId: outreach.id,
        channel: params.channel,
        approvalStatus: outreach.approval_status,
      },
    }),
  );

  return {
    outreach,
    usage: {
      promptTokens: llmRes.promptTokens,
      completionTokens: llmRes.completionTokens,
      estimatedCostIdr: llmRes.estimatedCostIdr,
    },
  };
}

export async function reviseOutreachDraft(
  params: ReviseOutreachDraftParams,
  customDeps: Partial<Pick<OutreachAgentDeps, 'generateJson' | 'apiPublicBaseUrl'>> = {},
): Promise<{ subject: string | null; draftMessage: string; usage: TokenUsage }> {
  if (params.currentRevisionCount >= MAX_OUTREACH_REVISIONS) {
    throw new AppError(
      400,
      'MAX_REVISIONS_EXCEEDED',
      `Batas revisi otomatis AI (${MAX_OUTREACH_REVISIONS}x) telah tercapai. Silakan edit manual atau tolak draf ini.`,
    );
  }

  const generateJson = customDeps.generateJson ?? generateStructuredJson;
  const businessContextBlock = buildBusinessContextBlock(params.workspace);
  const userPrompt = [
    `KANAL: ${params.channel}`,
    businessContextBlock,
    `Calon Mitra: ${params.companyName} (${params.city})`,
    params.previousSubject ? `Subject sebelumnya: ${params.previousSubject}` : '',
    `Draf sebelumnya:\n${params.previousDraft}`,
    `Catatan penolakan / koreksi manusia (WAJIB diikuti seluruhnya):\n${params.rejectionNote}`,
    params.channel === 'WHATSAPP'
      ? 'Aturan kanal: WHATSAPP maksimal 80 kata, subject HARUS null, tanpa URL palsu. Format JSON wajib: {"subject": null, "message_body": "..."}'
      : 'Aturan kanal: EMAIL maksimal 160 kata, sertakan subject profesional, tanpa URL palsu. Format JSON wajib: {"subject": "...", "message_body": "..."}',
  ]
    .filter(Boolean)
    .join('\n\n');

  const llmRes = await generateJson({
    workspace: params.workspace,
    tier: 'FAST',
    systemPrompt: OUTREACH_AGENT_SYSTEM_PROMPT,
    userPrompt,
    schema: OutreachDraftSchema,
    config: params.llmConfig,
  });

  const officialDocUrl = buildOfficialProposalLink(
    { id: params.proposalId, file_url: params.proposalFileUrl },
    params.workspace.id,
    customDeps.apiPublicBaseUrl,
  );

  const draftMessage = injectDeterministicDocumentLink(llmRes.data.message_body, officialDocUrl);
  const subject =
    params.channel === 'EMAIL'
      ? llmRes.data.subject?.trim() ||
        params.previousSubject ||
        `Penawaran Kerja Sama B2B - ${params.workspace.business_name}`
      : null;

  return {
    subject,
    draftMessage,
    usage: {
      promptTokens: llmRes.promptTokens,
      completionTokens: llmRes.completionTokens,
      estimatedCostIdr: llmRes.estimatedCostIdr,
    },
  };
}
