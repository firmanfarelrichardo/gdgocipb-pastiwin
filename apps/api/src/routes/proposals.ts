import path from 'node:path';
import {
  GenerateProposalsRequestSchema,
  MAX_PIPELINE_CONCURRENCY,
  PartnerAuditSchema,
  ProposalListQuerySchema,
  detectPhoneType,
  type DocMode,
  type GenerateProposalsItemResult,
  type PartnerAudit,
  type ProposalDetailResponse,
  type ProposalLeadMeta,
  type ProposalListItem,
} from '@temuinrekan/shared';
import { Router } from 'express';
import { runDocumentAgent } from '../agents/documentAgent.js';
import { runOutreachAgent } from '../agents/outreachAgent.js';
import type { LeadRecord } from '../agents/pipeline.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import { normalizeBusinessContext } from '../lib/businessContextPrompt.js';
import {
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
  loadBundledTemplateFile,
} from '../lib/docProcessor.js';
import { AppError } from '../lib/errors.js';
import {
  createWorkspaceMiddleware,
  lookupWorkspaceInSupabase,
  type WorkspaceLookupFn,
  type WorkspaceRecord,
} from '../middleware/workspace.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ProposalsRouteDeps {
  lookupWorkspace: WorkspaceLookupFn;
  listProposals: (workspaceId: string, docMode?: DocMode) => Promise<ProposalListItem[]>;
  getProposalDetail: (
    workspaceId: string,
    proposalId: string,
  ) => Promise<ProposalDetailResponse | null>;
  getLeadsByIds: (workspaceId: string, leadIds: string[]) => Promise<LeadRecord[]>;
  markLeadDocReady: (workspaceId: string, leadId: string) => Promise<void>;
  runDocumentAgentFn: typeof runDocumentAgent;
  runOutreachAgentFn: typeof runOutreachAgent;
  createSignedStorageUrl: (bucket: string, storagePath: string) => Promise<string>;
  loadBundledTemplate: typeof loadBundledTemplateFile;
}

async function runWithConcurrencyLimit<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx] as T, idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

function buildAuditFromLead(lead: LeadRecord): PartnerAudit {
  const parsed = PartnerAuditSchema.safeParse(lead.rubric_evaluation_json);
  if (parsed.success) {
    return parsed.data;
  }

  const raw = lead.rubric_evaluation_json ?? {};
  const executiveSummary =
    typeof raw.executive_summary === 'string' && raw.executive_summary.trim().length >= 10
      ? raw.executive_summary.trim()
      : `${lead.company_name} (${lead.category}) di ${lead.city} dipilih manusia untuk tahap penawaran kerja sama dengan skor audit ${lead.qualification_score}/100.`;
  const recommendedAngle =
    typeof raw.recommended_angle === 'string' && raw.recommended_angle.trim().length >= 10
      ? raw.recommended_angle.trim()
      : `Tawarkan skema kemitraan B2B resmi yang selaras dengan profil operasional ${lead.company_name} di ${lead.city}.`;
  const rawCriteria = Array.isArray(raw.criteria_scores) ? raw.criteria_scores : [];
  const criteriaScores =
    rawCriteria.length > 0
      ? rawCriteria
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const rec = item as Record<string, unknown>;
            return {
              criterion_id: String(rec.criterion_id ?? 'fit'),
              criterion_name: String(rec.criterion_name ?? 'Kesesuaian Mitra B2B'),
              max_weight: Math.max(1, Number(rec.max_weight ?? rec.max_points ?? 100)),
              awarded_score: Math.max(
                0,
                Number(rec.awarded_score ?? rec.earned_points ?? lead.qualification_score),
              ),
              evidence: String(rec.evidence ?? `Skor kualifikasi ${lead.qualification_score}/100.`),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
      : [
          {
            criterion_id: 'human_shortlist',
            criterion_name: 'Seleksi Manusia (Shortlist)',
            max_weight: 100,
            awarded_score: Math.max(0, Math.min(100, lead.qualification_score)),
            evidence: `Kandidat ${lead.company_name} telah diverifikasi dan dipilih manusia untuk lanjut pembuatan dokumen.`,
          },
        ];

  return {
    passed_hard_filters: true,
    failed_filter_reason: null,
    criteria_scores: criteriaScores,
    executive_summary: executiveSummary,
    recommended_angle: recommendedAngle,
  };
}

function deriveGoalContext(workspace: WorkspaceRecord, explicitGoal?: string): string {
  if (explicitGoal && explicitGoal.trim().length > 0) {
    return explicitGoal.trim();
  }
  const ctx = normalizeBusinessContext(workspace.business_context_json);
  const parts = [
    `Penawaran kerja sama B2B dari ${workspace.business_name} (${workspace.business_type}).`,
    ctx.business_summary ? `Profil usaha: ${ctx.business_summary}` : '',
    ctx.ideal_partner_criteria ? `Kriteria mitra: ${ctx.ideal_partner_criteria}` : '',
  ].filter(Boolean);
  return parts.join(' ');
}

function deriveFileName(
  fileUrl: string,
  docMode: DocMode,
  companyName?: string | null,
): string {
  const cleanUrl = fileUrl.split('?')[0] ?? fileUrl;
  const lastSegment = path.basename(cleanUrl);
  if (lastSegment && /\.(pdf|docx)$/i.test(lastSegment)) {
    return lastSegment;
  }

  const slug = (companyName || 'mitra-b2b')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  return docMode === 'FILLED_DOCX'
    ? `surat-kerjasama-${slug}.docx`
    : `proposal-${slug}.pdf`;
}

function normalizeLeadMeta(row: Record<string, unknown> | undefined): ProposalLeadMeta | null {
  if (!row) return null;
  const contact =
    row.contact_info_json && typeof row.contact_info_json === 'object'
      ? (row.contact_info_json as Record<string, unknown>)
      : {};
  const phone = typeof contact.phone === 'string' ? contact.phone : null;
  const officePhone = typeof contact.office_phone === 'string' ? contact.office_phone : null;
  const whatsappNumber =
    typeof contact.whatsapp_number === 'string' ? contact.whatsapp_number : null;
  const email = typeof contact.email === 'string' ? contact.email : null;
  const picName = typeof contact.pic_name === 'string' ? contact.pic_name : null;

  return {
    id: String(row.id),
    company_name: String(row.company_name ?? 'Mitra B2B'),
    category: String(row.category ?? 'Bisnis B2B'),
    city: String(row.city ?? '-'),
    address: typeof row.address === 'string' ? row.address : null,
    phone,
    office_phone: officePhone,
    whatsapp_number: whatsappNumber,
    email,
    pic_name: picName,
    phone_type: detectPhoneType(whatsappNumber ?? phone ?? officePhone),
    qualification_score:
      row.qualification_score !== undefined ? Number(row.qualification_score) : undefined,
    status: typeof row.status === 'string' ? row.status : undefined,
  };
}

function normalizeProposalRow(
  row: Record<string, unknown>,
  lead: ProposalLeadMeta | null,
): ProposalListItem {
  const docMode = row.doc_mode as DocMode;
  const fileUrl = String(row.file_url ?? '');
  return {
    id: String(row.id),
    workspace_id: String(row.workspace_id),
    lead_id: String(row.lead_id),
    doc_mode: docMode,
    template_variables_json:
      row.template_variables_json && typeof row.template_variables_json === 'object'
        ? (row.template_variables_json as Record<string, unknown>)
        : null,
    structured_content_json:
      row.structured_content_json && typeof row.structured_content_json === 'object'
        ? (row.structured_content_json as Record<string, unknown>)
        : null,
    file_url: fileUrl,
    file_mime_type: String(
      row.file_mime_type ?? (docMode === 'FILLED_DOCX' ? DOCX_MIME_TYPE : PDF_MIME_TYPE),
    ),
    file_name: deriveFileName(fileUrl, docMode, lead?.company_name),
    created_at: String(row.created_at ?? new Date().toISOString()),
    lead,
  };
}

function parsePrivateStorageUrl(
  fileUrl: string,
): { bucket: string; storagePath: string } | null {
  if (fileUrl.startsWith('storage://')) {
    const rest = fileUrl.slice('storage://'.length);
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      return {
        bucket: rest.slice(0, slashIdx),
        storagePath: rest.slice(slashIdx + 1),
      };
    }
  }

  const marker = '/storage/v1/object/public/uploaded-templates/';
  const privateMarker = '/storage/v1/object/uploaded-templates/';
  if (fileUrl.includes(marker)) {
    return {
      bucket: 'uploaded-templates',
      storagePath: fileUrl.split(marker)[1] ?? '',
    };
  }
  if (fileUrl.includes(privateMarker)) {
    return {
      bucket: 'uploaded-templates',
      storagePath: fileUrl.split(privateMarker)[1] ?? '',
    };
  }
  return null;
}

function createSupabaseProposalsDeps(): ProposalsRouteDeps {
  return {
    lookupWorkspace: lookupWorkspaceInSupabase,
    async listProposals(workspaceId, docMode) {
      const supabase = requireSupabaseAdmin();
      let query = supabase
        .from('proposals')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (docMode) {
        query = query.eq('doc_mode', docMode);
      }

      const [proposalsRes, leadsRes] = await Promise.all([
        query,
        supabase
          .from('leads')
          .select('id, company_name, category, city, address, contact_info_json, qualification_score, status')
          .eq('workspace_id', workspaceId),
      ]);

      if (proposalsRes.error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat daftar dokumen kerja sama.');
      }

      const leadMap = new Map<string, ProposalLeadMeta>();
      for (const rawLead of leadsRes.data ?? []) {
        const meta = normalizeLeadMeta(rawLead as Record<string, unknown>);
        if (meta) leadMap.set(meta.id, meta);
      }

      return (proposalsRes.data ?? []).map((raw) => {
        const row = raw as Record<string, unknown>;
        const lead = leadMap.get(String(row.lead_id)) ?? null;
        return normalizeProposalRow(row, lead);
      });
    },
    async getProposalDetail(workspaceId, proposalId) {
      if (!UUID_REGEX.test(proposalId)) {
        return null;
      }

      const supabase = requireSupabaseAdmin();
      const { data: proposalRow, error } = await supabase
        .from('proposals')
        .select('*')
        .eq('id', proposalId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') return null;
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat detail dokumen.');
      }
      if (!proposalRow) return null;

      const row = proposalRow as Record<string, unknown>;
      const { data: leadRow } = await supabase
        .from('leads')
        .select('id, company_name, category, city, address, contact_info_json, qualification_score, status')
        .eq('id', String(row.lead_id))
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      const lead = normalizeLeadMeta((leadRow as Record<string, unknown> | null) ?? undefined);
      const proposal = normalizeProposalRow(row, lead);

      let extractedText: string | null = null;
      if (
        proposal.structured_content_json &&
        typeof proposal.structured_content_json.extracted_text === 'string'
      ) {
        extractedText = proposal.structured_content_json.extracted_text;
      } else if (proposal.doc_mode === 'UPLOADED_PDF') {
        const { data: uploadedRow } = await supabase
          .from('uploaded_documents')
          .select('extracted_text')
          .eq('workspace_id', workspaceId)
          .eq('file_url', proposal.file_url)
          .maybeSingle();
        if (uploadedRow && typeof uploadedRow.extracted_text === 'string') {
          extractedText = uploadedRow.extracted_text;
        }
      }

      return {
        proposal,
        extracted_text: extractedText,
      };
    },
    async getLeadsByIds(workspaceId, leadIds) {
      const validIds = leadIds.filter((id) => UUID_REGEX.test(id));
      if (validIds.length === 0) return [];
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .eq('workspace_id', workspaceId)
        .in('id', validIds);

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat daftar mitra untuk pembuatan dokumen.');
      }

      return (data ?? []).map((raw) => {
        const row = raw as Record<string, unknown>;
        return {
          id: String(row.id),
          workspace_id: String(row.workspace_id),
          last_run_id: row.last_run_id ? String(row.last_run_id) : null,
          place_id: row.place_id ? String(row.place_id) : null,
          company_name: String(row.company_name ?? 'Mitra B2B'),
          category: String(row.category ?? 'Bisnis B2B'),
          city: String(row.city ?? '-'),
          address: typeof row.address === 'string' ? row.address : null,
          contact_info_json:
            row.contact_info_json && typeof row.contact_info_json === 'object'
              ? (row.contact_info_json as Record<string, unknown>)
              : {},
          raw_place_data_json:
            row.raw_place_data_json && typeof row.raw_place_data_json === 'object'
              ? (row.raw_place_data_json as Record<string, unknown>)
              : {},
          data_source: (row.data_source as LeadRecord['data_source']) ?? 'SIMULATED_DIRECTORY',
          qualification_score: Number(row.qualification_score ?? 0),
          rubric_evaluation_json:
            row.rubric_evaluation_json && typeof row.rubric_evaluation_json === 'object'
              ? (row.rubric_evaluation_json as Record<string, unknown>)
              : {},
          status: (row.status as LeadRecord['status']) ?? 'SHORTLISTED',
          is_custom: Boolean(row.is_custom),
        };
      });
    },
    async markLeadDocReady(workspaceId, leadId) {
      const supabase = requireSupabaseAdmin();
      const { error } = await supabase
        .from('leads')
        .update({
          status: 'DOC_READY',
          updated_at: new Date().toISOString(),
        })
        .eq('id', leadId)
        .eq('workspace_id', workspaceId);

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memperbarui status mitra ke DOC_READY.');
      }
    },
    runDocumentAgentFn: runDocumentAgent,
    runOutreachAgentFn: runOutreachAgent,
    async createSignedStorageUrl(bucket, storagePath) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(storagePath, 3600);

      if (error || !data?.signedUrl) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'Berkas dokumen tidak ditemukan pada Supabase Storage.',
        );
      }
      return data.signedUrl;
    },
    loadBundledTemplate: loadBundledTemplateFile,
  };
}

export function createProposalsRouter(customDeps?: Partial<ProposalsRouteDeps>): Router {
  const deps: ProposalsRouteDeps = {
    ...createSupabaseProposalsDeps(),
    ...customDeps,
  };

  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });
  const requireWsAllowQuery = createWorkspaceMiddleware({
    allowQueryParam: true,
    lookupWorkspace: deps.lookupWorkspace,
  });

  // Phase 2 Document & Outreach Studio: buat dokumen + antrekan draf multi-kanal untuk mitra pilihan manusia
  router.post('/generate', requireWs, async (req, res, next) => {
    try {
      const payload = GenerateProposalsRequestSchema.parse(req.body);
      const workspace = req.workspace!;
      const uniqueLeadIds = Array.from(new Set(payload.leadIds));
      const uniqueChannels = Array.from(new Set(payload.channels));

      const foundLeads = await deps.getLeadsByIds(workspace.id, uniqueLeadIds);
      if (foundLeads.length === 0) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'Tidak ada mitra yang ditemukan pada workspace ini untuk daftar ID yang dipilih.',
        );
      }

      const foundMap = new Map(foundLeads.map((lead) => [lead.id, lead]));
      const goalPrompt = deriveGoalContext(workspace, payload.goalContext);
      const noopEmit = () => {};

      const processedResults = await runWithConcurrencyLimit(
        uniqueLeadIds,
        MAX_PIPELINE_CONCURRENCY,
        async (leadId): Promise<GenerateProposalsItemResult> => {
          const lead = foundMap.get(leadId);
          if (!lead) {
            return {
              leadId,
              companyName: 'Mitra Tidak Ditemukan',
              status: 'FAILED',
              outreachIds: [],
              error: 'Mitra tidak ditemukan pada workspace ini.',
            };
          }

          try {
            const audit = buildAuditFromLead(lead);
            const docRes = await deps.runDocumentAgentFn(
              {
                workspace,
                lead,
                audit,
                goalPrompt,
                docMode: payload.docMode,
                uploadedDocId: payload.uploadedDocId ?? undefined,
              },
              noopEmit,
            );

            await deps.markLeadDocReady(workspace.id, lead.id);

            const outreachIds: string[] = [];
            for (const channel of uniqueChannels) {
              const outreachRes = await deps.runOutreachAgentFn(
                {
                  workspace,
                  lead,
                  audit,
                  proposal: docRes.proposal,
                  channel,
                },
                noopEmit,
              );
              outreachIds.push(outreachRes.outreach.id);
            }

            return {
              leadId: lead.id,
              companyName: lead.company_name,
              status: 'GENERATED',
              proposalId: docRes.proposal.id,
              outreachIds,
            };
          } catch (err) {
            return {
              leadId: lead.id,
              companyName: lead.company_name,
              status: 'FAILED',
              outreachIds: [],
              error:
                err instanceof Error
                  ? err.message
                  : 'Gagal membuat dokumen atau draf penawaran.',
            };
          }
        },
      );

      const generatedCount = processedResults.filter((r) => r.status === 'GENERATED').length;
      const failedCount = processedResults.length - generatedCount;
      const stagedOutreachCount = processedResults.reduce(
        (sum, r) => sum + r.outreachIds.length,
        0,
      );

      res.status(200).json({
        generatedCount,
        failedCount,
        stagedOutreachCount,
        results: processedResults,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', requireWs, async (req, res, next) => {
    try {
      const query = ProposalListQuerySchema.parse(req.query);
      const proposals = await deps.listProposals(req.workspaceId!, query.docMode);
      res.status(200).json(proposals);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requireWs, async (req, res, next) => {
    try {
      const proposalId = String(req.params.id ?? '');
      const detail = await deps.getProposalDetail(req.workspaceId!, proposalId);
      if (!detail) {
        throw new AppError(404, 'NOT_FOUND', 'Dokumen kerja sama tidak ditemukan.');
      }
      res.status(200).json(detail);
    } catch (err) {
      next(err);
    }
  });

  // Lintas domain (iframe PDF & tautan wa.me): mendukung ?workspaceId= atau header X-Workspace-Id
  router.get('/:id/file', requireWsAllowQuery, async (req, res, next) => {
    try {
      const proposalId = String(req.params.id ?? '');
      const detail = await deps.getProposalDetail(req.workspaceId!, proposalId);
      if (!detail) {
        throw new AppError(404, 'NOT_FOUND', 'Dokumen kerja sama tidak ditemukan.');
      }

      const { proposal } = detail;
      const fileUrl = proposal.file_url.trim();

      // 1. Private Supabase Storage bucket -> signed URL redirect
      const privateStorage = parsePrivateStorageUrl(fileUrl);
      if (privateStorage && privateStorage.storagePath) {
        const signedUrl = await deps.createSignedStorageUrl(
          privateStorage.bucket,
          privateStorage.storagePath,
        );
        res.redirect(302, signedUrl);
        return;
      }

      // 2. Public HTTP(S) URL (bucket generated-documents) -> redirect langsung
      if (/^https?:\/\//i.test(fileUrl) && !fileUrl.includes('temuinrekan.example')) {
        res.redirect(302, fileUrl);
        return;
      }

      // 3. Bundled sample template fallback (/templates/...) -> alirkan file asli
      const templateFileName = fileUrl.endsWith('.docx') || proposal.doc_mode === 'FILLED_DOCX'
        ? 'template_kerjasama_apotek.docx'
        : 'profil_apotek_contoh.pdf';
      const fileBuffer = await deps.loadBundledTemplate(templateFileName);
      const mimeType =
        proposal.file_mime_type ||
        (templateFileName.endsWith('.docx') ? DOCX_MIME_TYPE : PDF_MIME_TYPE);

      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${proposal.file_name.replace(/"/g, '')}"`,
      );
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.status(200).send(fileBuffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
