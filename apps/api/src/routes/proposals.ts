import path from 'node:path';
import {
  ProposalListQuerySchema,
  type DocMode,
  type ProposalDetailResponse,
  type ProposalLeadMeta,
  type ProposalListItem,
} from '@temuinrekan/shared';
import { Router } from 'express';
import { requireSupabaseAdmin } from '../config/supabase.js';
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
  createSignedStorageUrl: (bucket: string, storagePath: string) => Promise<string>;
  loadBundledTemplate: typeof loadBundledTemplateFile;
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
  return {
    id: String(row.id),
    company_name: String(row.company_name ?? 'Mitra B2B'),
    category: String(row.category ?? 'Bisnis B2B'),
    city: String(row.city ?? '-'),
    address: typeof row.address === 'string' ? row.address : null,
    phone: typeof contact.phone === 'string' ? contact.phone : null,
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
