import { randomUUID } from 'node:crypto';
import {
  MAX_CANDIDATES_PER_RUN,
  MAX_PIPELINE_CONCURRENCY,
  SseAgentEventSchema,
  type ApprovalStatus,
  type CustomLeadRequest,
  type DataSource,
  type DocMode,
  type DynamicRubric,
  type LeadStatus,
  type ModelSource,
  type OutreachChannel,
  type PartnerAudit,
  type RunStatus,
  type SseAgentEvent,
} from '@temuinrekan/shared';
import { requireSupabaseAdmin } from '../config/supabase.js';
import type { LlmRouterRuntimeConfig, TokenUsage } from '../lib/llmRouter.js';
import {
  searchBusinessDirectory,
  type NormalizedPlace,
  type PlacesClientDeps,
} from '../lib/placesClient.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { runAuditorAgent, type AuditorDeps } from './auditorAgent.js';
import { runDocumentAgent } from './documentAgent.js';
import { runOrchestrator, type OrchestratorDeps } from './orchestrator.js';
import { runOutreachAgent } from './outreachAgent.js';
import { assertHardLockCompliance } from './toolRegistry.js';

export interface LeadRecord {
  id: string;
  workspace_id: string;
  last_run_id: string | null;
  place_id: string | null;
  company_name: string;
  category: string;
  city: string;
  address: string | null;
  contact_info_json: Record<string, unknown>;
  raw_place_data_json: Record<string, unknown>;
  data_source: DataSource;
  qualification_score: number;
  rubric_evaluation_json: Record<string, unknown>;
  status: LeadStatus;
  is_custom: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProposalRecord {
  id: string;
  workspace_id: string;
  lead_id: string;
  doc_mode: DocMode;
  template_variables_json: Record<string, unknown> | null;
  structured_content_json: Record<string, unknown> | null;
  file_url: string;
  file_mime_type: string;
  created_at?: string;
}

export interface OutreachRecord {
  id: string;
  workspace_id: string;
  lead_id: string;
  proposal_id: string;
  channel: OutreachChannel;
  subject: string | null;
  draft_message: string;
  approval_status: ApprovalStatus;
  revision_count: number;
  rejection_note: string | null;
  approved_by: string | null;
  sent_at: string | null;
  sandbox_payload_json: Record<string, unknown> | null;
  created_at?: string;
}

export type DownstreamDocumentAgentFn = (
  params: {
    workspace: WorkspaceRecord;
    lead: LeadRecord;
    audit: PartnerAudit;
    goalPrompt: string;
    docMode: DocMode;
    uploadedDocId?: string;
  },
  emit: (event: SseAgentEvent) => void,
) => Promise<{ proposal: ProposalRecord; usage: TokenUsage }>;

export type DownstreamOutreachAgentFn = (
  params: {
    workspace: WorkspaceRecord;
    lead: LeadRecord;
    audit: PartnerAudit;
    proposal: ProposalRecord;
    channel: OutreachChannel;
    docSummaryText?: string | null;
  },
  emit: (event: SseAgentEvent) => void,
) => Promise<{ outreach: OutreachRecord; usage: TokenUsage }>;

export interface PipelineStore {
  updateRun: (
    runId: string,
    patch: {
      dynamic_rubric_json?: DynamicRubric | null;
      subtasks_json?: string[];
      tool_trace_json?: SseAgentEvent[];
      token_usage_json?: Record<string, unknown>;
      estimated_cost_idr?: number;
      model_source?: ModelSource;
      model_used?: string;
      data_source?: DataSource;
      duration_ms?: number | null;
      status?: RunStatus;
    },
  ) => Promise<void>;
  upsertLead: (payload: {
    id?: string;
    workspace_id: string;
    last_run_id: string;
    place_id: string | null;
    company_name: string;
    category: string;
    city: string;
    address: string | null;
    contact_info_json: Record<string, unknown>;
    raw_place_data_json: Record<string, unknown>;
    data_source: DataSource;
    qualification_score: number;
    rubric_evaluation_json: Record<string, unknown>;
    status: LeadStatus;
    is_custom: boolean;
  }) => Promise<LeadRecord>;
  updateLeadStatus: (leadId: string, workspaceId: string, status: LeadStatus) => Promise<void>;
  getUploadedDocSummary: (
    workspaceId: string,
    uploadedDocId: string,
  ) => Promise<{ fileUrl: string; extractedText: string | null } | null>;
  insertProposal: (payload: {
    workspace_id: string;
    lead_id: string;
    doc_mode: DocMode;
    template_variables_json: Record<string, unknown> | null;
    structured_content_json: Record<string, unknown> | null;
    file_url: string;
    file_mime_type: string;
  }) => Promise<ProposalRecord>;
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

export interface RunAgentPipelineParams {
  runId: string;
  workspace: WorkspaceRecord;
  goalPrompt: string;
  scoreThreshold: number;
  docMode: DocMode;
  uploadedDocId?: string;
  useDefaultTemplate?: boolean;
  channel: OutreachChannel;
  llmConfig?: LlmRouterRuntimeConfig;
}

export interface RunCustomLeadPipelineParams {
  runId: string;
  leadId: string;
  workspace: WorkspaceRecord;
  customLead: CustomLeadRequest;
  llmConfig?: LlmRouterRuntimeConfig;
}

export interface PipelineDeps {
  store?: PipelineStore;
  orchestratorDeps?: OrchestratorDeps;
  auditorDeps?: AuditorDeps;
  placesDeps?: PlacesClientDeps;
  runOrchestratorFn?: typeof runOrchestrator;
  searchDirectoryFn?: typeof searchBusinessDirectory;
  runAuditorFn?: typeof runAuditorAgent;
  runDocumentAgentFn?: DownstreamDocumentAgentFn;
  runOutreachAgentFn?: DownstreamOutreachAgentFn;
  now?: () => number;
}

export interface RunAgentPipelineResult {
  runId: string;
  status: RunStatus;
  dataSource: DataSource;
  qualifiedCount: number;
  disqualifiedCount: number;
  failedCount: number;
  estimatedCostIdr: number;
  durationMs: number;
}

export function createSupabasePipelineStore(): PipelineStore {
  return {
    async updateRun(runId, patch) {
      const supabase = requireSupabaseAdmin();
      const { error } = await supabase.from('agent_runs').update(patch).eq('id', runId);
      if (error) {
        throw new Error(`Gagal memperbarui agent_runs (${runId}): ${error.message}`);
      }
    },
    async upsertLead(payload) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('leads')
        .upsert(
          {
            workspace_id: payload.workspace_id,
            last_run_id: payload.last_run_id,
            place_id: payload.place_id,
            company_name: payload.company_name,
            category: payload.category,
            city: payload.city,
            address: payload.address,
            contact_info_json: payload.contact_info_json,
            raw_place_data_json: payload.raw_place_data_json,
            data_source: payload.data_source,
            qualification_score: payload.qualification_score,
            rubric_evaluation_json: payload.rubric_evaluation_json,
            status: payload.status,
            is_custom: payload.is_custom,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'workspace_id,company_name,city' },
        )
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(`Gagal menyimpan lead ke CRM: ${error?.message ?? 'unknown'}`);
      }
      return data as LeadRecord;
    },
    async updateLeadStatus(leadId, workspaceId, status) {
      const supabase = requireSupabaseAdmin();
      const { error } = await supabase
        .from('leads')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', leadId)
        .eq('workspace_id', workspaceId);
      if (error) {
        throw new Error(`Gagal memperbarui status lead: ${error.message}`);
      }
    },
    async getUploadedDocSummary(workspaceId, uploadedDocId) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('uploaded_documents')
        .select('file_url, extracted_text')
        .eq('id', uploadedDocId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        fileUrl: String(data.file_url),
        extractedText: typeof data.extracted_text === 'string' ? data.extracted_text : null,
      };
    },
    async insertProposal(payload) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase.from('proposals').insert(payload).select('*').single();
      if (error || !data) {
        throw new Error(`Gagal menyimpan proposal: ${error?.message ?? 'unknown'}`);
      }
      return data as ProposalRecord;
    },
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

export async function runWithConcurrencyLimit<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let nextIndex = 0;

  const workers = Array.from({ length: limit }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) break;

      const item = items[current]!;
      const [settled] = await Promise.allSettled([worker(item, current)]);
      if (settled) {
        results[current] = settled;
      }
    }
  });

  await Promise.all(workers);
  return results;
}

function makeEvent(
  type: SseAgentEvent['type'],
  details: {
    agent?: string;
    tool?: string;
    status?: SseAgentEvent['status'];
    payload?: Record<string, unknown>;
  } = {},
): SseAgentEvent {
  return SseAgentEventSchema.parse({
    type,
    timestamp: new Date().toISOString(),
    ...(details.agent ? { agent: details.agent } : {}),
    ...(details.tool ? { tool: details.tool } : {}),
    ...(details.status ? { status: details.status } : {}),
    payload: details.payload ?? {},
  });
}

// shortcut: fallback adapter until Dev 3 merges documentAgent.ts & outreachAgent.ts (D3-07); swap via PipelineDeps or import once D3-07 lands.
export function createFallbackDocumentAgent(store: PipelineStore): DownstreamDocumentAgentFn {
  return async (params, emit) => {
    let fileUrl = '/templates/profil_apotek_contoh.pdf';
    let fileMimeType = 'application/pdf';
    let templateVariables: Record<string, unknown> | null = null;
    let structuredContent: Record<string, unknown> | null = null;

    if (params.uploadedDocId) {
      const uploaded = await store.getUploadedDocSummary(
        params.workspace.id,
        params.uploadedDocId,
      );
      if (uploaded?.fileUrl) {
        fileUrl = uploaded.fileUrl;
      }
    }

    if (params.docMode === 'FILLED_DOCX') {
      fileMimeType =
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      if (!params.uploadedDocId) {
        fileUrl = '/templates/template_kerjasama_apotek.docx';
      }
      templateVariables = {
        nama_mitra: params.lead.company_name,
        alamat_mitra: params.lead.address ?? params.lead.city,
        alasan_kecocokan: params.audit.executive_summary,
        tanggal: new Date().toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
        nama_pengirim: params.workspace.business_name,
      };
    } else if (params.docMode === 'AI_PDF') {
      structuredContent = {
        proposal_title: `Proposal Kerja Sama B2B — ${params.lead.company_name}`,
        identified_gaps: [
          params.audit.executive_summary,
          'Potensi peningkatan efisiensi koordinasi pengadaan dan layanan mitra.',
        ],
        proposed_solutions: [
          params.audit.recommended_angle,
          `Kolaborasi terstruktur bersama ${params.workspace.business_name}.`,
        ],
        recommended_tier: 'Pro',
        packages: [
          {
            tier: 'Basic',
            name: 'Paket Rintisan',
            price_idr: 2500000,
            deliverables: ['Penawaran kerja sama standar', 'Dukungan koordinasi awal'],
          },
          {
            tier: 'Pro',
            name: 'Paket Mitra Terpadu',
            price_idr: 5500000,
            deliverables: ['Implementasi terintegrasi', 'Monitoring & evaluasi bulanan'],
          },
          {
            tier: 'Enterprise',
            name: 'Paket Skala Penuh',
            price_idr: 12000000,
            deliverables: ['Integrasi penuh & SLA prioritas', 'Pendampingan khusus tim'],
          },
        ],
      };
    }

    const proposal = await store.insertProposal({
      workspace_id: params.workspace.id,
      lead_id: params.lead.id,
      doc_mode: params.docMode,
      template_variables_json: templateVariables,
      structured_content_json: structuredContent,
      file_url: fileUrl,
      file_mime_type: fileMimeType,
    });

    emit(
      makeEvent('DOC_READY', {
        agent: 'Document & Proposal Agent',
        tool: 'prepare_cooperation_doc',
        status: 'done',
        payload: {
          leadId: params.lead.id,
          companyName: params.lead.company_name,
          proposalId: proposal.id,
          docMode: params.docMode,
          fileUrl: proposal.file_url,
        },
      }),
    );

    return {
      proposal,
      usage: { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 },
    };
  };
}

// shortcut: fallback adapter until Dev 3 merges outreachAgent.ts (D3-07); always stages PENDING_APPROVAL per FR-03 Hard Lock.
export function createFallbackOutreachAgent(store: PipelineStore): DownstreamOutreachAgentFn {
  return async (params, emit) => {
    const docLinkLine = `\n\nDokumen kerja sama dapat ditinjau di: ${params.proposal.file_url}`;
    const subject =
      params.channel === 'EMAIL'
        ? `Penawaran Kerja Sama B2B — ${params.workspace.business_name}`
        : null;

    const bodyCore =
      params.channel === 'WHATSAPP'
        ? `Halo Tim ${params.lead.company_name}, kami dari ${params.workspace.business_name} (${params.workspace.owner_name}) melihat kecocokan yang sangat baik dengan profil usaha Anda di ${params.lead.city}. ${params.audit.recommended_angle} Besar harapan kami dapat menjalin kerja sama strategis.${docLinkLine}`
        : `Yth. Tim ${params.lead.company_name},\n\nPerkenalkan kami dari ${params.workspace.business_name}. Berdasarkan evaluasi profil mitra di ${params.lead.city}, kami menilai perusahaan Anda sangat relevan untuk bermitra bersama kami. ${params.audit.recommended_angle}\n\nKami telah menyiapkan dokumen kerja sama terlampir untuk dapat ditinjau.${docLinkLine}\n\nHormat kami,\n${params.workspace.owner_name}\n${params.workspace.contact_info}`;

    const outreach = await store.insertOutreach({
      workspace_id: params.workspace.id,
      lead_id: params.lead.id,
      proposal_id: params.proposal.id,
      channel: params.channel,
      subject,
      draft_message: bodyCore,
      approval_status: 'PENDING_APPROVAL',
      revision_count: 0,
    });

    emit(
      makeEvent('DRAFT_STAGED', {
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
      usage: { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 },
    };
  };
}

function addUsage(acc: TokenUsage, delta: TokenUsage): TokenUsage {
  return {
    promptTokens: acc.promptTokens + delta.promptTokens,
    completionTokens: acc.completionTokens + delta.completionTokens,
    estimatedCostIdr: Math.round((acc.estimatedCostIdr + delta.estimatedCostIdr) * 100) / 100,
  };
}

function toLeadContactInfo(place: NormalizedPlace): Record<string, unknown> {
  return {
    phone: place.phone,
    website: place.website,
  };
}

async function processSingleCandidate(input: {
  place: NormalizedPlace;
  runId: string;
  workspace: WorkspaceRecord;
  rubric: Extract<DynamicRubric, { is_valid_b2b_request: true }>;
  goalPrompt: string;
  scoreThreshold: number;
  docMode: DocMode;
  uploadedDocId?: string;
  channel: OutreachChannel;
  dataSource: DataSource;
  isCustom: boolean;
  existingLeadId?: string;
  llmConfig?: LlmRouterRuntimeConfig;
  store: PipelineStore;
  runAuditor: typeof runAuditorAgent;
  auditorDeps?: AuditorDeps;
  runDocAgent: DownstreamDocumentAgentFn;
  runOutreachAgent: DownstreamOutreachAgentFn;
  emit: (event: SseAgentEvent) => void;
}): Promise<{
  qualified: boolean;
  usage: TokenUsage;
  lead: LeadRecord;
}> {
  let totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 };

  try {
    const auditResult = await input.runAuditor(
      {
        workspace: input.workspace,
        place: input.place,
        rubric: input.rubric,
        goalPrompt: input.goalPrompt,
        llmConfig: input.llmConfig,
      },
      input.auditorDeps,
    );
    totalUsage = addUsage(totalUsage, auditResult.usage);

    const qualified =
      auditResult.audit.passed_hard_filters && auditResult.totalScore >= input.scoreThreshold;
    const initialStatus: LeadStatus = qualified ? 'QUALIFIED' : 'DISQUALIFIED';

    const savedLead = await input.store.upsertLead({
      id: input.existingLeadId,
      workspace_id: input.workspace.id,
      last_run_id: input.runId,
      place_id: input.place.placeId,
      company_name: input.place.companyName,
      category: input.place.category,
      city: input.place.city,
      address: input.place.address,
      contact_info_json: toLeadContactInfo(input.place),
      raw_place_data_json: input.place.rawPlaceData,
      data_source: input.dataSource,
      qualification_score: auditResult.totalScore,
      rubric_evaluation_json: {
        ...auditResult.audit,
        score_threshold: input.scoreThreshold,
      },
      status: initialStatus,
      is_custom: input.isCustom,
    });

    input.emit(
      makeEvent('LEAD_AUDITED', {
        agent: 'Prospect & Auditor Agent',
        tool: 'evaluate_partner_rubric',
        status: qualified ? 'done' : 'warning',
        payload: {
          leadId: savedLead.id,
          companyName: savedLead.company_name,
          city: savedLead.city,
          score: auditResult.totalScore,
          threshold: input.scoreThreshold,
          qualified,
          status: initialStatus,
          passedHardFilters: auditResult.audit.passed_hard_filters,
          failedFilterReason: auditResult.audit.failed_filter_reason,
        },
      }),
    );

    if (!qualified) {
      return { qualified: false, usage: totalUsage, lead: savedLead };
    }

    const docResult = await input.runDocAgent(
      {
        workspace: input.workspace,
        lead: savedLead,
        audit: auditResult.audit,
        goalPrompt: input.goalPrompt,
        docMode: input.docMode,
        uploadedDocId: input.uploadedDocId,
      },
      input.emit,
    );
    totalUsage = addUsage(totalUsage, docResult.usage);

    await input.store.updateLeadStatus(savedLead.id, input.workspace.id, 'DOC_READY');
    const docReadyLead: LeadRecord = { ...savedLead, status: 'DOC_READY' };

    const outreachResult = await input.runOutreachAgent(
      {
        workspace: input.workspace,
        lead: docReadyLead,
        audit: auditResult.audit,
        proposal: docResult.proposal,
        channel: input.channel,
      },
      input.emit,
    );
    totalUsage = addUsage(totalUsage, outreachResult.usage);

    return { qualified: true, usage: totalUsage, lead: docReadyLead };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Kegagalan tidak terduga saat memproses mitra.';

    try {
      await input.store.upsertLead({
        id: input.existingLeadId,
        workspace_id: input.workspace.id,
        last_run_id: input.runId,
        place_id: input.place.placeId,
        company_name: input.place.companyName,
        category: input.place.category,
        city: input.place.city,
        address: input.place.address,
        contact_info_json: toLeadContactInfo(input.place),
        raw_place_data_json: input.place.rawPlaceData,
        data_source: input.dataSource,
        qualification_score: 0,
        rubric_evaluation_json: {
          passed_hard_filters: false,
          failed_filter_reason: message,
          criteria_scores: [],
          executive_summary: `Proses audit gagal untuk ${input.place.companyName}: ${message}`,
          recommended_angle: 'Jalankan ulang evaluasi mitra ini.',
          score_threshold: input.scoreThreshold,
        },
        status: 'FAILED',
        is_custom: input.isCustom,
      });
    } catch {
      // Ignore secondary persistence failure while marking candidate FAILED.
    }

    input.emit(
      makeEvent('TOOL_CALL', {
        agent: 'Prospect & Auditor Agent',
        tool: 'evaluate_partner_rubric',
        status: 'warning',
        payload: {
          companyName: input.place.companyName,
          failed: true,
          message,
        },
      }),
    );

    throw err;
  }
}

export async function runAgentPipeline(
  params: RunAgentPipelineParams,
  emitExternal: (event: SseAgentEvent) => void,
  deps: PipelineDeps = {},
): Promise<RunAgentPipelineResult> {
  assertHardLockCompliance();

  const store = deps.store ?? createSupabasePipelineStore();
  const runOrchestratorFn = deps.runOrchestratorFn ?? runOrchestrator;
  const searchDirectoryFn = deps.searchDirectoryFn ?? searchBusinessDirectory;
  const runAuditorFn = deps.runAuditorFn ?? runAuditorAgent;
  const runDocAgent =
    deps.runDocumentAgentFn ??
    (deps.store ? createFallbackDocumentAgent(store) : runDocumentAgent);
  const runOutreachAgentFn =
    deps.runOutreachAgentFn ??
    (deps.store ? createFallbackOutreachAgent(store) : runOutreachAgent);
  const now = deps.now ?? (() => Date.now());

  const startedAt = now();
  const traceEvents: SseAgentEvent[] = [];
  const emit = (event: SseAgentEvent) => {
    traceEvents.push(event);
    emitExternal(event);
  };

  let totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 };
  let modelSource: ModelSource = params.workspace.byok_enabled ? 'BYOK' : 'SYSTEM';
  let modelUsed = 'deepseek-reasoner';
  let dataSource: DataSource = 'GOOGLE_PLACES';

  try {
    const orchResult = await runOrchestratorFn(
      {
        workspace: params.workspace,
        goalPrompt: params.goalPrompt,
        docMode: params.docMode,
        scoreThreshold: params.scoreThreshold,
        llmConfig: params.llmConfig,
      },
      deps.orchestratorDeps,
    );

    totalUsage = addUsage(totalUsage, orchResult.usage);
    modelSource = orchResult.modelSource;
    modelUsed = orchResult.modelUsed;

    if (!orchResult.rubric.is_valid_b2b_request) {
      emit(
        makeEvent('ERROR', {
          agent: 'Mini CEO Orchestrator',
          tool: 'plan_subtasks',
          status: 'error',
          payload: {
            code: 'NON_B2B_REQUEST',
            message: orchResult.rubric.rejection_reason,
          },
        }),
      );

      const durationMs = Math.max(0, now() - startedAt);
      await store.updateRun(params.runId, {
        dynamic_rubric_json: orchResult.rubric,
        subtasks_json: [],
        tool_trace_json: traceEvents,
        token_usage_json: { ...totalUsage },
        estimated_cost_idr: totalUsage.estimatedCostIdr,
        model_source: modelSource,
        model_used: modelUsed,
        duration_ms: durationMs,
        status: 'FAILED',
      });

      return {
        runId: params.runId,
        status: 'FAILED',
        dataSource,
        qualifiedCount: 0,
        disqualifiedCount: 0,
        failedCount: 0,
        estimatedCostIdr: totalUsage.estimatedCostIdr,
        durationMs,
      };
    }

    const validRubric = orchResult.rubric;

    await store.updateRun(params.runId, {
      dynamic_rubric_json: validRubric,
      subtasks_json: validRubric.subtasks,
      model_source: modelSource,
      model_used: modelUsed,
    });

    emit(
      makeEvent('RUBRIC_CREATED', {
        agent: 'Mini CEO Orchestrator',
        tool: 'plan_subtasks',
        status: 'done',
        payload: {
          rubric: validRubric,
          hard_filters: validRubric.hard_filters,
          weighted_criteria: validRubric.weighted_criteria,
          subtasks: validRubric.subtasks,
          totalWeight: 100,
        },
      }),
    );

    const searchResult = await searchDirectoryFn(
      {
        searchQuery: validRubric.search_query,
        city: validRubric.target_city,
        maxResults: MAX_CANDIDATES_PER_RUN,
      },
      deps.placesDeps,
    );

    dataSource = searchResult.dataSource;
    const candidates = searchResult.places.slice(0, MAX_CANDIDATES_PER_RUN);

    emit(
      makeEvent('TOOL_CALL', {
        agent: 'Prospect & Auditor Agent',
        tool: 'search_business_directory',
        status: candidates.length > 0 ? 'done' : 'warning',
        payload: {
          found: candidates.length,
          dataSource,
          cacheHit: searchResult.cacheHit,
          searchQuery: validRubric.search_query,
          city: validRubric.target_city,
        },
      }),
    );

    if (candidates.length === 0) {
      const durationMs = Math.max(0, now() - startedAt);
      const completeEvent = makeEvent('COMPLETE', {
        status: 'done',
        payload: {
          status: 'COMPLETED',
          qualifiedCount: 0,
          disqualifiedCount: 0,
          failedCount: 0,
          emptyReason: 'ZERO_RESULTS',
          message:
            'Tidak ditemukan bisnis yang cocok. Coba perluas kata kunci pencarian atau wilayah target.',
          estimatedCostIdr: totalUsage.estimatedCostIdr,
          durationMs,
        },
      });
      emit(completeEvent);

      await store.updateRun(params.runId, {
        tool_trace_json: traceEvents,
        token_usage_json: { ...totalUsage },
        estimated_cost_idr: totalUsage.estimatedCostIdr,
        data_source: dataSource,
        duration_ms: durationMs,
        status: 'COMPLETED',
      });

      return {
        runId: params.runId,
        status: 'COMPLETED',
        dataSource,
        qualifiedCount: 0,
        disqualifiedCount: 0,
        failedCount: 0,
        estimatedCostIdr: totalUsage.estimatedCostIdr,
        durationMs,
      };
    }

    const settledResults = await runWithConcurrencyLimit(
      candidates,
      MAX_PIPELINE_CONCURRENCY,
      async (place) =>
        processSingleCandidate({
          place,
          runId: params.runId,
          workspace: params.workspace,
          rubric: validRubric,
          goalPrompt: params.goalPrompt,
          scoreThreshold: params.scoreThreshold,
          docMode: params.docMode,
          uploadedDocId: params.uploadedDocId,
          channel: params.channel,
          dataSource,
          isCustom: false,
          llmConfig: params.llmConfig,
          store,
          runAuditor: runAuditorFn,
          auditorDeps: deps.auditorDeps,
          runDocAgent,
          runOutreachAgent: runOutreachAgentFn,
          emit,
        }),
    );

    let qualifiedCount = 0;
    let disqualifiedCount = 0;
    let failedCount = 0;

    for (const result of settledResults) {
      if (result.status === 'fulfilled') {
        totalUsage = addUsage(totalUsage, result.value.usage);
        if (result.value.qualified) {
          qualifiedCount += 1;
        } else {
          disqualifiedCount += 1;
        }
      } else {
        failedCount += 1;
      }
    }

    const succeededCount = qualifiedCount + disqualifiedCount;
    const finalStatus: RunStatus =
      failedCount > 0 && succeededCount === 0
        ? 'FAILED'
        : failedCount > 0
          ? 'PARTIAL_SUCCESS'
          : 'COMPLETED';

    const emptyReason =
      succeededCount > 0 && qualifiedCount === 0 ? 'ALL_DISQUALIFIED' : undefined;

    const durationMs = Math.max(0, now() - startedAt);
    emit(
      makeEvent('COMPLETE', {
        status: finalStatus === 'COMPLETED' ? 'done' : 'warning',
        payload: {
          status: finalStatus,
          qualifiedCount,
          disqualifiedCount,
          failedCount,
          dataSource,
          ...(emptyReason
            ? {
                emptyReason,
                message:
                  'Semua kandidat berada di bawah ambang skor atau tidak lolos syarat mutlak. Coba turunkan slider ambang skor.',
              }
            : {}),
          estimatedCostIdr: totalUsage.estimatedCostIdr,
          durationMs,
        },
      }),
    );

    await store.updateRun(params.runId, {
      tool_trace_json: traceEvents,
      token_usage_json: { ...totalUsage },
      estimated_cost_idr: totalUsage.estimatedCostIdr,
      model_source: modelSource,
      model_used: modelUsed,
      data_source: dataSource,
      duration_ms: durationMs,
      status: finalStatus,
    });

    return {
      runId: params.runId,
      status: finalStatus,
      dataSource,
      qualifiedCount,
      disqualifiedCount,
      failedCount,
      estimatedCostIdr: totalUsage.estimatedCostIdr,
      durationMs,
    };
  } catch (err) {
    const durationMs = Math.max(0, now() - startedAt);
    const errCode =
      err && typeof err === 'object' && 'code' in err ? String(err.code) : 'INTERNAL_ERROR';
    const errAction =
      err && typeof err === 'object' && 'action' in err && typeof err.action === 'string'
        ? err.action
        : undefined;
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan internal saat menjalankan pipeline.';

    emit(
      makeEvent('ERROR', {
        agent: 'Pipeline Controller',
        status: 'error',
        payload: {
          code: errCode,
          message,
          ...(errAction ? { action: errAction } : {}),
        },
      }),
    );

    try {
      await store.updateRun(params.runId, {
        tool_trace_json: traceEvents,
        token_usage_json: { ...totalUsage },
        estimated_cost_idr: totalUsage.estimatedCostIdr,
        model_source: modelSource,
        model_used: modelUsed,
        data_source: dataSource,
        duration_ms: durationMs,
        status: 'FAILED',
      });
    } catch {
      // Best-effort run status persistence.
    }

    return {
      runId: params.runId,
      status: 'FAILED',
      dataSource,
      qualifiedCount: 0,
      disqualifiedCount: 0,
      failedCount: 1,
      estimatedCostIdr: totalUsage.estimatedCostIdr,
      durationMs,
    };
  }
}

export async function runCustomLeadPipeline(
  params: RunCustomLeadPipelineParams,
  emitExternal: (event: SseAgentEvent) => void,
  deps: PipelineDeps = {},
): Promise<RunAgentPipelineResult> {
  assertHardLockCompliance();

  const store = deps.store ?? createSupabasePipelineStore();
  const runOrchestratorFn = deps.runOrchestratorFn ?? runOrchestrator;
  const runAuditorFn = deps.runAuditorFn ?? runAuditorAgent;
  const runDocAgent =
    deps.runDocumentAgentFn ??
    (deps.store ? createFallbackDocumentAgent(store) : runDocumentAgent);
  const runOutreachAgentFn =
    deps.runOutreachAgentFn ??
    (deps.store ? createFallbackOutreachAgent(store) : runOutreachAgent);
  const now = deps.now ?? (() => Date.now());

  const startedAt = now();
  const traceEvents: SseAgentEvent[] = [];
  const emit = (event: SseAgentEvent) => {
    traceEvents.push(event);
    emitExternal(event);
  };

  let totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, estimatedCostIdr: 0 };
  let modelSource: ModelSource = params.workspace.byok_enabled ? 'BYOK' : 'SYSTEM';
  let modelUsed = 'deepseek-reasoner';

  try {
    const orchResult = await runOrchestratorFn(
      {
        workspace: params.workspace,
        goalPrompt: params.customLead.goalPrompt,
        docMode: params.customLead.docMode,
        scoreThreshold: params.customLead.scoreThreshold,
        llmConfig: params.llmConfig,
      },
      deps.orchestratorDeps,
    );

    totalUsage = addUsage(totalUsage, orchResult.usage);
    modelSource = orchResult.modelSource;
    modelUsed = orchResult.modelUsed;

    if (!orchResult.rubric.is_valid_b2b_request) {
      emit(
        makeEvent('ERROR', {
          agent: 'Mini CEO Orchestrator',
          tool: 'plan_subtasks',
          status: 'error',
          payload: {
            code: 'NON_B2B_REQUEST',
            message: orchResult.rubric.rejection_reason,
          },
        }),
      );

      const durationMs = Math.max(0, now() - startedAt);
      await store.updateRun(params.runId, {
        dynamic_rubric_json: orchResult.rubric,
        subtasks_json: [],
        tool_trace_json: traceEvents,
        token_usage_json: { ...totalUsage },
        estimated_cost_idr: totalUsage.estimatedCostIdr,
        model_source: modelSource,
        model_used: modelUsed,
        data_source: 'CUSTOM_INPUT',
        duration_ms: durationMs,
        status: 'FAILED',
      });

      return {
        runId: params.runId,
        status: 'FAILED',
        dataSource: 'CUSTOM_INPUT',
        qualifiedCount: 0,
        disqualifiedCount: 0,
        failedCount: 0,
        estimatedCostIdr: totalUsage.estimatedCostIdr,
        durationMs,
      };
    }

    const validRubric = orchResult.rubric;

    await store.updateRun(params.runId, {
      dynamic_rubric_json: validRubric,
      subtasks_json: validRubric.subtasks,
      model_source: modelSource,
      model_used: modelUsed,
      data_source: 'CUSTOM_INPUT',
    });

    emit(
      makeEvent('RUBRIC_CREATED', {
        agent: 'Mini CEO Orchestrator',
        tool: 'plan_subtasks',
        status: 'done',
        payload: {
          rubric: validRubric,
          hard_filters: validRubric.hard_filters,
          weighted_criteria: validRubric.weighted_criteria,
          subtasks: validRubric.subtasks,
          totalWeight: 100,
        },
      }),
    );

    const customPlace: NormalizedPlace = {
      placeId: `custom_${params.leadId || randomUUID()}`,
      companyName: params.customLead.company_name,
      category: params.customLead.category,
      city: params.customLead.city,
      address: params.customLead.address ?? params.customLead.city,
      businessStatus: 'OPERATIONAL',
      rating: params.customLead.rating ?? 4.5,
      userRatingCount: params.customLead.reviews_count ?? 12,
      phone: params.customLead.phone ?? null,
      website: params.customLead.website ?? null,
      types: ['custom_b2b_lead'],
      reviews: params.customLead.notes
        ? [{ text: params.customLead.notes, rating: params.customLead.rating ?? 5, author: 'Input Pengguna' }]
        : [],
      rawPlaceData: {
        businessStatus: 'OPERATIONAL',
        rating: params.customLead.rating ?? 4.5,
        userRatingCount: params.customLead.reviews_count ?? 12,
        nationalPhoneNumber: params.customLead.phone ?? null,
        websiteUri: params.customLead.website ?? null,
        notes: params.customLead.notes ?? null,
        isCustom: true,
      },
    };

    const candidateResult = await processSingleCandidate({
      place: customPlace,
      runId: params.runId,
      workspace: params.workspace,
      rubric: validRubric,
      goalPrompt: params.customLead.goalPrompt,
      scoreThreshold: params.customLead.scoreThreshold,
      docMode: params.customLead.docMode,
      uploadedDocId: params.customLead.uploadedDocId ?? undefined,
      channel: params.customLead.channel,
      dataSource: 'CUSTOM_INPUT',
      isCustom: true,
      existingLeadId: params.leadId,
      llmConfig: params.llmConfig,
      store,
      runAuditor: runAuditorFn,
      auditorDeps: deps.auditorDeps,
      runDocAgent,
      runOutreachAgent: runOutreachAgentFn,
      emit,
    });

    totalUsage = addUsage(totalUsage, candidateResult.usage);

    const qualifiedCount = candidateResult.qualified ? 1 : 0;
    const disqualifiedCount = candidateResult.qualified ? 0 : 1;
    const durationMs = Math.max(0, now() - startedAt);

    emit(
      makeEvent('COMPLETE', {
        status: 'done',
        payload: {
          status: 'COMPLETED',
          qualifiedCount,
          disqualifiedCount,
          failedCount: 0,
          dataSource: 'CUSTOM_INPUT',
          estimatedCostIdr: totalUsage.estimatedCostIdr,
          durationMs,
        },
      }),
    );

    await store.updateRun(params.runId, {
      tool_trace_json: traceEvents,
      token_usage_json: { ...totalUsage },
      estimated_cost_idr: totalUsage.estimatedCostIdr,
      model_source: modelSource,
      model_used: modelUsed,
      data_source: 'CUSTOM_INPUT',
      duration_ms: durationMs,
      status: 'COMPLETED',
    });

    return {
      runId: params.runId,
      status: 'COMPLETED',
      dataSource: 'CUSTOM_INPUT',
      qualifiedCount,
      disqualifiedCount,
      failedCount: 0,
      estimatedCostIdr: totalUsage.estimatedCostIdr,
      durationMs,
    };
  } catch (err) {
    const durationMs = Math.max(0, now() - startedAt);
    const errCode =
      err && typeof err === 'object' && 'code' in err ? String(err.code) : 'INTERNAL_ERROR';
    const message =
      err instanceof Error ? err.message : 'Gagal memproses bisnis kustom.';

    emit(
      makeEvent('ERROR', {
        agent: 'Pipeline Controller',
        status: 'error',
        payload: { code: errCode, message },
      }),
    );

    try {
      await store.updateRun(params.runId, {
        tool_trace_json: traceEvents,
        token_usage_json: { ...totalUsage },
        estimated_cost_idr: totalUsage.estimatedCostIdr,
        data_source: 'CUSTOM_INPUT',
        duration_ms: durationMs,
        status: 'FAILED',
      });
    } catch {
      // Best-effort status persistence.
    }

    return {
      runId: params.runId,
      status: 'FAILED',
      dataSource: 'CUSTOM_INPUT',
      qualifiedCount: 0,
      disqualifiedCount: 0,
      failedCount: 1,
      estimatedCostIdr: totalUsage.estimatedCostIdr,
      durationMs,
    };
  }
}
