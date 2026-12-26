import path from 'node:path';
import {
  ApproveOutreachRequestSchema,
  ApprovalStatusSchema,
  BatchApproveOutreachRequestSchema,
  MAX_OUTREACH_REVISIONS,
  RejectOutreachRequestSchema,
  UpdateLeadContactRequestSchema,
  UpdateOutreachRequestSchema,
  detectPhoneType,
  type ApprovalStatus,
  type ApproveResultItem,
  type DocMode,
  type EmailTargetMode,
  type OutreachQueueItem,
  type PhoneType,
  type ProposalLeadMeta,
  type TestEmailStatus,
  type UpdateLeadContactRequest,
} from '@temuinrekan/shared';
import { Router } from 'express';
import { Resend } from 'resend';
import { reviseOutreachDraft } from '../agents/outreachAgent.js';
import { env } from '../config/env.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../lib/errors.js';
import {
  createWorkspaceMiddleware,
  lookupWorkspaceInSupabase,
  type WorkspaceLookupFn,
  type WorkspaceRecord,
} from '../middleware/workspace.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OutreachRecordWithRelations {
  item: OutreachQueueItem;
}

export interface SendTestEmailInput {
  to: string;
  subject: string;
  text: string;
  from: string;
  apiKey: string;
}

export interface OutreachRouteDeps {
  lookupWorkspace: WorkspaceLookupFn;
  resendApiKey?: string;
  resendFromEmail?: string;
  sendResendEmail: (input: SendTestEmailInput) => Promise<void>;
  reviseDraft: typeof reviseOutreachDraft;
  listOutreach: (
    workspaceId: string,
    statuses?: ApprovalStatus[],
  ) => Promise<OutreachQueueItem[]>;
  getOutreachById: (
    workspaceId: string,
    outreachId: string,
  ) => Promise<OutreachQueueItem | null>;
  updatePendingDraft: (
    workspaceId: string,
    outreachId: string,
    patch: { draft_message: string; subject?: string | null },
  ) => Promise<OutreachQueueItem | null>;
  updateLeadContact: (
    workspaceId: string,
    leadId: string,
    patch: UpdateLeadContactRequest,
  ) => Promise<boolean>;
  claimPendingForApproval: (
    workspaceId: string,
    outreachId: string,
  ) => Promise<OutreachQueueItem | null>;
  finalizeSentOutreach: (input: {
    workspaceId: string;
    outreachId: string;
    leadId: string;
    approvedBy: string;
    sentAt: string;
    sandboxPayload: Record<string, unknown>;
  }) => Promise<void>;
  applyRevisionResult: (input: {
    workspaceId: string;
    outreachId: string;
    subject: string | null;
    draftMessage: string;
    rejectionNote: string;
    nextRevisionCount: number;
  }) => Promise<boolean>;
  markRejected: (input: {
    workspaceId: string;
    outreachId: string;
    rejectionNote: string;
  }) => Promise<boolean>;
}

/**
 * Normalisasi nomor telepon Indonesia menjadi tautan pratinjau wa.me/62...
 * Mengembalikan null apabila nomor tidak tersedia atau tidak memiliki digit valid.
 */
export function normalizeWhatsAppPreviewUrl(
  phone: string | null | undefined,
  message: string,
): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('0062')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  } else if (!digits.startsWith('62') && digits.length >= 9 && digits.length <= 12) {
    digits = `62${digits}`;
  }

  if (digits.length < 9 || digits.length > 15) {
    return null;
  }

  const trimmedMsg = message.trim().slice(0, 1200);
  return `https://wa.me/${digits}?text=${encodeURIComponent(trimmedMsg)}`;
}

/**
 * Menyusun tautan mailto: untuk membuka email client pengguna secara langsung
 * dengan penerima, subjek, dan isi pesan (+ tautan dokumen) sudah terisi.
 */
export function buildMailtoUrl(
  email: string | null | undefined,
  subject: string | null | undefined,
  body: string,
): string | null {
  const trimmed = email?.trim();
  if (!trimmed || !trimmed.includes('@')) return null;
  const safeSubject = (subject?.trim() || 'Penawaran Kerja Sama B2B').slice(0, 180);
  const safeBody = body.trim().slice(0, 1500);
  return `mailto:${trimmed}?subject=${encodeURIComponent(safeSubject)}&body=${encodeURIComponent(safeBody)}`;
}

/**
 * Menyusun tautan Gmail Web Compose agar langsung membuka tab Gmail di browser
 * (tidak membuka Outlook desktop) dengan tujuan, subjek, dan isi pesan sudah terisi.
 */
export function buildGmailComposeUrl(
  email: string | null | undefined,
  subject: string | null | undefined,
  body: string,
): string | null {
  const trimmed = email?.trim();
  if (!trimmed || !trimmed.includes('@')) return null;
  const safeSubject = (subject?.trim() || 'Penawaran Kerja Sama B2B').slice(0, 180);
  const safeBody = body.trim().slice(0, 1500);
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: trimmed,
    su: safeSubject,
    body: safeBody,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/**
 * FR-03 Architectural Hard Lock:
 * Fungsi pengiriman sandbox HANYA hidup di route HTTP terverifikasi persetujuan manusia.
 * Tidak pernah didaftarkan di toolRegistry.ts dan tidak pernah mengirim cold-blast
 * ke email scraping Google Places — pengiriman Resend hanya ke test_email atau email
 * yang diinput manual secara eksplisit oleh pengguna.
 */
async function dispatchToSandbox(params: {
  item: OutreachQueueItem;
  workspace: WorkspaceRecord;
  sendToTestEmail: boolean;
  emailTargetMode?: EmailTargetMode;
  deps: Pick<OutreachRouteDeps, 'resendApiKey' | 'resendFromEmail' | 'sendResendEmail'>;
}): Promise<{
  whatsappPreviewUrl: string | null;
  mailtoUrl: string | null;
  gmailComposeUrl: string | null;
  phoneType: PhoneType;
  testEmailStatus: TestEmailStatus;
  sandboxPayload: Record<string, unknown>;
}> {
  const { item, workspace, sendToTestEmail, emailTargetMode, deps } = params;
  const effectiveEmailMode: EmailTargetMode =
    emailTargetMode ?? (sendToTestEmail ? 'TEST_EMAIL' : 'SKIP');

  const explicitWa = item.lead?.whatsapp_number?.trim() || null;
  const fallbackPhone = item.lead?.phone?.trim() || item.lead?.office_phone?.trim() || null;
  const preferredPhone = explicitWa ?? fallbackPhone;
  const phoneType: PhoneType = detectPhoneType(preferredPhone);

  // Prioritas: nomor WA yang diisi user; fallback ke phone hanya jika terdeteksi nomor seluler WA.
  const whatsappPreviewUrl = explicitWa
    ? normalizeWhatsAppPreviewUrl(explicitWa, item.draft_message)
    : phoneType === 'MOBILE_WA'
      ? normalizeWhatsAppPreviewUrl(fallbackPhone, item.draft_message)
      : null;

  const baseSubject =
    item.subject ||
    `Penawaran Kerja Sama B2B ${workspace.business_name} untuk ${item.lead?.company_name ?? 'Mitra'}`;

  const targetEmail =
    effectiveEmailMode === 'LEAD_EMAIL'
      ? item.lead?.email?.trim() || null
      : effectiveEmailMode === 'TEST_EMAIL'
        ? workspace.test_email?.trim() || null
        : null;

  const mailtoRecipient =
    item.lead?.email?.trim() ||
    (effectiveEmailMode === 'TEST_EMAIL' ? workspace.test_email?.trim() || null : null);
  const mailtoUrl = buildMailtoUrl(mailtoRecipient, baseSubject, item.draft_message);
  const gmailComposeUrl = buildGmailComposeUrl(mailtoRecipient, baseSubject, item.draft_message);

  let testEmailStatus: TestEmailStatus = 'SKIPPED';
  let emailNote: string | undefined;

  if (effectiveEmailMode !== 'SKIP' && targetEmail) {
    const apiKey = deps.resendApiKey;
    const fromEmail =
      deps.resendFromEmail ?? 'TemuinRekan Sandbox <onboarding@resend.dev>';
    const subject =
      effectiveEmailMode === 'TEST_EMAIL'
        ? item.subject ||
          `[Sandbox Test] Penawaran B2B ${workspace.business_name} untuk ${item.lead?.company_name ?? 'Mitra'}`
        : baseSubject;
    const text =
      effectiveEmailMode === 'TEST_EMAIL'
        ? `${item.draft_message}\n\n---\nSalinan uji Sandbox TemuinRekan (hanya dikirim ke test_email pemilik workspace, tidak ke mitra eksternal).`
        : item.draft_message;

    if (apiKey) {
      try {
        await deps.sendResendEmail({
          to: targetEmail,
          from: fromEmail,
          subject,
          text,
          apiKey,
        });
        testEmailStatus = 'SENT_VIA_RESEND';
      } catch (err) {
        testEmailStatus = 'SIMULATED_EMAIL_LOGGED';
        emailNote =
          err instanceof Error
            ? `Fallback sandbox: ${err.message.slice(0, 120)}`
            : 'Fallback sandbox karena layanan Resend tidak tersedia.';
      }
    } else {
      testEmailStatus = 'SIMULATED_EMAIL_LOGGED';
      emailNote = 'RESEND_API_KEY kosong; dicatat di Sandbox Inbox.';
    }
  } else if (effectiveEmailMode === 'LEAD_EMAIL' && !targetEmail) {
    emailNote = 'Email mitra belum diisi; gunakan tombol Edit Kontak untuk melengkapi email mitra.';
  }

  const dispatchedAt = new Date().toISOString();
  const sandboxPayload: Record<string, unknown> = {
    sandboxStatus: 'DELIVERED_TO_SANDBOX',
    testEmailStatus,
    emailTargetMode: effectiveEmailMode,
    whatsappPreviewUrl,
    mailtoUrl,
    gmailComposeUrl,
    phoneType,
    channel: item.channel,
    companyName: item.lead?.company_name ?? 'Mitra B2B',
    recipientPhone: preferredPhone,
    recipientEmail: item.lead?.email ?? null,
    targetEmail,
    targetTestEmail: effectiveEmailMode === 'TEST_EMAIL' ? workspace.test_email : null,
    proposalId: item.proposal_id,
    proposalFileUrl: item.proposal?.file_url ?? null,
    dispatchedAt,
    ...(emailNote ? { note: emailNote } : {}),
  };

  return {
    whatsappPreviewUrl,
    mailtoUrl,
    gmailComposeUrl,
    phoneType,
    testEmailStatus,
    sandboxPayload,
  };
}

function deriveProposalFileName(fileUrl: string, docMode: DocMode): string {
  const cleanUrl = fileUrl.split('?')[0] ?? fileUrl;
  const base = path.basename(cleanUrl);
  if (base && /\.(pdf|docx)$/i.test(base)) {
    return base;
  }
  return docMode === 'FILLED_DOCX' ? 'dokumen-kerjasama.docx' : 'proposal-kerjasama.pdf';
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

function normalizeOutreachRow(
  row: Record<string, unknown>,
  lead: ProposalLeadMeta | null,
  proposalRow: Record<string, unknown> | undefined,
): OutreachQueueItem {
  const proposal = proposalRow
    ? {
        id: String(proposalRow.id),
        doc_mode: proposalRow.doc_mode as DocMode,
        file_url: String(proposalRow.file_url ?? ''),
        file_mime_type: String(proposalRow.file_mime_type ?? 'application/pdf'),
        file_name: deriveProposalFileName(
          String(proposalRow.file_url ?? ''),
          proposalRow.doc_mode as DocMode,
        ),
      }
    : null;

  return {
    id: String(row.id),
    workspace_id: String(row.workspace_id),
    lead_id: String(row.lead_id),
    proposal_id: String(row.proposal_id),
    channel: row.channel as OutreachQueueItem['channel'],
    subject: typeof row.subject === 'string' ? row.subject : null,
    draft_message: String(row.draft_message ?? ''),
    approval_status: row.approval_status as ApprovalStatus,
    revision_count: Number(row.revision_count ?? 0),
    rejection_note: typeof row.rejection_note === 'string' ? row.rejection_note : null,
    approved_by: typeof row.approved_by === 'string' ? row.approved_by : null,
    sent_at: typeof row.sent_at === 'string' ? row.sent_at : null,
    sandbox_payload_json:
      row.sandbox_payload_json && typeof row.sandbox_payload_json === 'object'
        ? (row.sandbox_payload_json as Record<string, unknown>)
        : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : undefined,
    lead,
    proposal,
  };
}

function parseStatusFilter(raw: unknown): ApprovalStatus[] | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  const str = Array.isArray(raw) ? raw.join(',') : String(raw);
  const tokens = str
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) return undefined;

  return tokens.map((token) => ApprovalStatusSchema.parse(token));
}

function createSupabaseOutreachDeps(): OutreachRouteDeps {
  const enrichRows = async (
    workspaceId: string,
    rows: Record<string, unknown>[],
  ): Promise<OutreachQueueItem[]> => {
    if (rows.length === 0) return [];
    const supabase = requireSupabaseAdmin();
    const [leadsRes, proposalsRes] = await Promise.all([
      supabase
        .from('leads')
        .select(
          'id, company_name, category, city, address, contact_info_json, qualification_score, status',
        )
        .eq('workspace_id', workspaceId),
      supabase
        .from('proposals')
        .select('id, doc_mode, file_url, file_mime_type')
        .eq('workspace_id', workspaceId),
    ]);

    const leadMap = new Map<string, ProposalLeadMeta>();
    for (const rawLead of leadsRes.data ?? []) {
      const meta = normalizeLeadMeta(rawLead as Record<string, unknown>);
      if (meta) leadMap.set(meta.id, meta);
    }

    const proposalMap = new Map<string, Record<string, unknown>>();
    for (const rawProp of proposalsRes.data ?? []) {
      const rec = rawProp as Record<string, unknown>;
      proposalMap.set(String(rec.id), rec);
    }

    return rows.map((row) =>
      normalizeOutreachRow(
        row,
        leadMap.get(String(row.lead_id)) ?? null,
        proposalMap.get(String(row.proposal_id)),
      ),
    );
  };

  return {
    lookupWorkspace: lookupWorkspaceInSupabase,
    resendApiKey: env.RESEND_API_KEY,
    resendFromEmail: env.RESEND_FROM_EMAIL,
    async sendResendEmail(input) {
      const resend = new Resend(input.apiKey);
      const res = await resend.emails.send({
        from: input.from,
        to: input.to,
        subject: input.subject,
        text: input.text,
      });
      if (res.error) {
        throw new Error(res.error.message);
      }
    },
    reviseDraft: reviseOutreachDraft,
    async listOutreach(workspaceId, statuses) {
      const supabase = requireSupabaseAdmin();
      let query = supabase
        .from('outreach_queue')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('updated_at', { ascending: false });

      if (statuses && statuses.length > 0) {
        query = query.in('approval_status', statuses);
      }

      const { data, error } = await query;
      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memuat antrean outreach.');
      }

      return enrichRows(workspaceId, (data ?? []) as Record<string, unknown>[]);
    },
    async getOutreachById(workspaceId, outreachId) {
      if (!UUID_REGEX.test(outreachId)) return null;
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('outreach_queue')
        .select('*')
        .eq('id', outreachId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') return null;
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membaca data outreach.');
      }
      if (!data) return null;
      const enriched = await enrichRows(workspaceId, [data as Record<string, unknown>]);
      return enriched[0] ?? null;
    },
    async updatePendingDraft(workspaceId, outreachId, patch) {
      if (!UUID_REGEX.test(outreachId)) return null;
      const supabase = requireSupabaseAdmin();
      const updateBody: Record<string, unknown> = {
        draft_message: patch.draft_message,
        updated_at: new Date().toISOString(),
      };
      if (patch.subject !== undefined) {
        updateBody.subject = patch.subject;
      }

      const { data, error } = await supabase
        .from('outreach_queue')
        .update(updateBody)
        .eq('id', outreachId)
        .eq('workspace_id', workspaceId)
        .eq('approval_status', 'PENDING_APPROVAL')
        .select('*')
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') return null;
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal menyimpan perubahan draf.');
      }
      if (!data) return null;
      const enriched = await enrichRows(workspaceId, [data as Record<string, unknown>]);
      return enriched[0] ?? null;
    },
    async updateLeadContact(workspaceId, leadId, patch) {
      if (!UUID_REGEX.test(leadId)) return false;
      const supabase = requireSupabaseAdmin();
      const { data: leadRow, error: readErr } = await supabase
        .from('leads')
        .select('id, contact_info_json')
        .eq('id', leadId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();

      if (readErr || !leadRow) {
        return false;
      }

      const currentContact =
        leadRow.contact_info_json && typeof leadRow.contact_info_json === 'object'
          ? { ...(leadRow.contact_info_json as Record<string, unknown>) }
          : {};

      // Jaga nomor kantor asli pada office_phone agar bukti audit tidak hilang
      if (
        !currentContact.office_phone &&
        typeof currentContact.phone === 'string' &&
        detectPhoneType(currentContact.phone) === 'LANDLINE'
      ) {
        currentContact.office_phone = currentContact.phone;
      }

      if (patch.whatsapp_number !== undefined) {
        currentContact.whatsapp_number = patch.whatsapp_number;
      }
      if (patch.office_phone !== undefined) {
        currentContact.office_phone = patch.office_phone;
      }
      if (patch.email !== undefined) {
        currentContact.email = patch.email;
      }
      if (patch.pic_name !== undefined) {
        currentContact.pic_name = patch.pic_name;
      }

      const { error: updateErr } = await supabase
        .from('leads')
        .update({
          contact_info_json: currentContact,
          updated_at: new Date().toISOString(),
        })
        .eq('id', leadId)
        .eq('workspace_id', workspaceId);

      if (updateErr) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memperbarui kontak mitra.');
      }
      return true;
    },
    // FR-04 Optimistic Locking: klaim atomik PENDING_APPROVAL -> APPROVED
    async claimPendingForApproval(workspaceId, outreachId) {
      if (!UUID_REGEX.test(outreachId)) return null;
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('outreach_queue')
        .update({
          approval_status: 'APPROVED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', outreachId)
        .eq('workspace_id', workspaceId)
        .eq('approval_status', 'PENDING_APPROVAL')
        .select('*')
        .maybeSingle();

      if (error) {
        if (error.code === '22P02') return null;
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mengunci draf untuk persetujuan.');
      }
      if (!data) return null;
      const enriched = await enrichRows(workspaceId, [data as Record<string, unknown>]);
      return enriched[0] ?? null;
    },
    async finalizeSentOutreach({
      workspaceId,
      outreachId,
      leadId,
      approvedBy,
      sentAt,
      sandboxPayload,
    }) {
      const supabase = requireSupabaseAdmin();
      const [outreachRes, leadRes] = await Promise.all([
        supabase
          .from('outreach_queue')
          .update({
            approval_status: 'SENT',
            approved_by: approvedBy,
            sent_at: sentAt,
            sandbox_payload_json: sandboxPayload,
            updated_at: sentAt,
          })
          .eq('id', outreachId)
          .eq('workspace_id', workspaceId),
        supabase
          .from('leads')
          .update({
            status: 'CONTACTED',
            updated_at: sentAt,
          })
          .eq('id', leadId)
          .eq('workspace_id', workspaceId),
      ]);

      if (outreachRes.error || leadRes.error) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          'Gagal menyelesaikan pencatatan pengiriman Sandbox.',
        );
      }
    },
    async applyRevisionResult({
      workspaceId,
      outreachId,
      subject,
      draftMessage,
      rejectionNote,
      nextRevisionCount,
    }) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('outreach_queue')
        .update({
          subject,
          draft_message: draftMessage,
          rejection_note: rejectionNote,
          revision_count: nextRevisionCount,
          approval_status: 'PENDING_APPROVAL',
          updated_at: new Date().toISOString(),
        })
        .eq('id', outreachId)
        .eq('workspace_id', workspaceId)
        .eq('approval_status', 'PENDING_APPROVAL')
        .select('id')
        .maybeSingle();

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal menyimpan hasil revisi AI.');
      }
      return Boolean(data);
    },
    async markRejected({ workspaceId, outreachId, rejectionNote }) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('outreach_queue')
        .update({
          approval_status: 'REJECTED',
          rejection_note: rejectionNote,
          updated_at: new Date().toISOString(),
        })
        .eq('id', outreachId)
        .eq('workspace_id', workspaceId)
        .eq('approval_status', 'PENDING_APPROVAL')
        .select('id')
        .maybeSingle();

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal menandai draf ditolak.');
      }
      return Boolean(data);
    },
  };
}

export function createOutreachRouter(customDeps?: Partial<OutreachRouteDeps>): Router {
  const deps: OutreachRouteDeps = {
    ...createSupabaseOutreachDeps(),
    ...customDeps,
  };

  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });

  // 1. GET /api/outreach?status=PENDING_APPROVAL atau ?status=SENT,REJECTED
  router.get('/', requireWs, async (req, res, next) => {
    try {
      const statuses = parseStatusFilter(req.query.status);
      const items = await deps.listOutreach(req.workspaceId!, statuses);
      res.status(200).json(items);
    } catch (err) {
      next(err);
    }
  });

  // 2a. PATCH /api/outreach/:id/contact (inline edit kontak WA/Email/PIC mitra di Approval Gate)
  router.patch('/:id/contact', requireWs, async (req, res, next) => {
    try {
      const outreachId = String(req.params.id ?? '');
      const payload = UpdateLeadContactRequestSchema.parse(req.body ?? {});
      const workspaceId = req.workspaceId!;

      const existing = await deps.getOutreachById(workspaceId, outreachId);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Draf outreach tidak ditemukan.');
      }

      const updatedLead = await deps.updateLeadContact(workspaceId, existing.lead_id, payload);
      if (!updatedLead) {
        throw new AppError(404, 'NOT_FOUND', 'Data mitra terkait draf ini tidak ditemukan.');
      }

      const refreshed = await deps.getOutreachById(workspaceId, outreachId);
      res.status(200).json(refreshed ?? existing);
    } catch (err) {
      next(err);
    }
  });

  // 2. PATCH /api/outreach/:id (edit manual sebelum disetujui)
  router.patch('/:id', requireWs, async (req, res, next) => {
    try {
      const outreachId = String(req.params.id ?? '');
      const payload = UpdateOutreachRequestSchema.parse(req.body);
      const workspaceId = req.workspaceId!;

      const existing = await deps.getOutreachById(workspaceId, outreachId);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Draf outreach tidak ditemukan.');
      }
      if (existing.approval_status !== 'PENDING_APPROVAL') {
        throw new AppError(
          409,
          'ALREADY_PROCESSED',
          'Draf ini sudah diproses sebelumnya dan tidak dapat diedit lagi.',
        );
      }

      const nextSubject =
        existing.channel === 'EMAIL'
          ? payload.subject !== undefined
            ? payload.subject
            : existing.subject
          : null;

      const updated = await deps.updatePendingDraft(workspaceId, outreachId, {
        draft_message: payload.draft_message,
        subject: nextSubject,
      });

      if (!updated) {
        throw new AppError(
          409,
          'ALREADY_PROCESSED',
          'Draf sudah diproses secara bersamaan oleh aksi lain.',
        );
      }

      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  // 3. POST /api/outreach/batch-approve (FR-03 Hard Lock + FR-04 Optimistic Locking)
  router.post('/batch-approve', requireWs, async (req, res, next) => {
    try {
      const payload = BatchApproveOutreachRequestSchema.parse(req.body);
      const workspace = req.workspace!;
      const uniqueIds = Array.from(new Set(payload.outreachIds));

      const results: ApproveResultItem[] = [];
      let skippedCount = 0;

      for (const outreachId of uniqueIds) {
        const claimed = await deps.claimPendingForApproval(workspace.id, outreachId);
        if (!claimed) {
          skippedCount += 1;
          continue;
        }

        const dispatched = await dispatchToSandbox({
          item: claimed,
          workspace,
          sendToTestEmail: payload.sendToTestEmail,
          emailTargetMode: payload.emailTargetMode,
          deps,
        });

        const sentAt = String(dispatched.sandboxPayload.dispatchedAt);
        await deps.finalizeSentOutreach({
          workspaceId: workspace.id,
          outreachId: claimed.id,
          leadId: claimed.lead_id,
          approvedBy: workspace.owner_name,
          sentAt,
          sandboxPayload: dispatched.sandboxPayload,
        });

        results.push({
          id: claimed.id,
          approval_status: 'SENT',
          whatsappPreviewUrl: dispatched.whatsappPreviewUrl,
          mailtoUrl: dispatched.mailtoUrl,
          gmailComposeUrl: dispatched.gmailComposeUrl,
          phoneType: dispatched.phoneType,
          sandboxStatus: 'DELIVERED_TO_SANDBOX',
          testEmailStatus: dispatched.testEmailStatus,
        });
      }

      res.status(200).json({
        processedCount: results.length,
        skippedCount,
        results,
      });
    } catch (err) {
      next(err);
    }
  });

  // 4. POST /api/outreach/:id/approve (Single Approve + Optimistic Locking 409)
  router.post('/:id/approve', requireWs, async (req, res, next) => {
    try {
      const outreachId = String(req.params.id ?? '');
      const payload = ApproveOutreachRequestSchema.parse(req.body ?? {});
      const workspace = req.workspace!;

      const claimed = await deps.claimPendingForApproval(workspace.id, outreachId);
      if (!claimed) {
        const existing = await deps.getOutreachById(workspace.id, outreachId);
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Draf outreach tidak ditemukan.');
        }
        throw new AppError(
          409,
          'ALREADY_PROCESSED',
          'Draf ini sudah disetujui atau ditolak sebelumnya.',
        );
      }

      const dispatched = await dispatchToSandbox({
        item: claimed,
        workspace,
        sendToTestEmail: payload.sendToTestEmail,
        emailTargetMode: payload.emailTargetMode,
        deps,
      });

      const sentAt = String(dispatched.sandboxPayload.dispatchedAt);
      await deps.finalizeSentOutreach({
        workspaceId: workspace.id,
        outreachId: claimed.id,
        leadId: claimed.lead_id,
        approvedBy: workspace.owner_name,
        sentAt,
        sandboxPayload: dispatched.sandboxPayload,
      });

      res.status(200).json({
        processedCount: 1,
        skippedCount: 0,
        results: [
          {
            id: claimed.id,
            approval_status: 'SENT',
            whatsappPreviewUrl: dispatched.whatsappPreviewUrl,
            mailtoUrl: dispatched.mailtoUrl,
            gmailComposeUrl: dispatched.gmailComposeUrl,
            phoneType: dispatched.phoneType,
            sandboxStatus: 'DELIVERED_TO_SANDBOX',
            testEmailStatus: dispatched.testEmailStatus,
          },
        ],
      });
    } catch (err) {
      next(err);
    }
  });

  // 5. POST /api/outreach/:id/reject (Tolak atau Reject & Regenerate maks. 2x)
  router.post('/:id/reject', requireWs, async (req, res, next) => {
    try {
      const outreachId = String(req.params.id ?? '');
      const payload = RejectOutreachRequestSchema.parse(req.body);
      const workspace = req.workspace!;

      const existing = await deps.getOutreachById(workspace.id, outreachId);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Draf outreach tidak ditemukan.');
      }
      if (existing.approval_status !== 'PENDING_APPROVAL') {
        throw new AppError(
          409,
          'ALREADY_PROCESSED',
          'Draf ini sudah diproses sebelumnya.',
        );
      }

      if (payload.regenerate) {
        if (existing.revision_count >= MAX_OUTREACH_REVISIONS) {
          throw new AppError(
            400,
            'MAX_REVISIONS_EXCEEDED',
            `Batas revisi otomatis AI (${MAX_OUTREACH_REVISIONS}x) telah tercapai. Silakan edit manual atau tolak draf ini.`,
          );
        }

        const revised = await deps.reviseDraft({
          workspace,
          channel: existing.channel,
          companyName: existing.lead?.company_name ?? 'Mitra B2B',
          city: existing.lead?.city ?? '-',
          proposalId: existing.proposal_id,
          proposalFileUrl: existing.proposal?.file_url ?? '',
          previousDraft: existing.draft_message,
          previousSubject: existing.subject,
          rejectionNote: payload.rejectionNote,
          currentRevisionCount: existing.revision_count,
        });

        const nextRevisionCount = existing.revision_count + 1;
        const saved = await deps.applyRevisionResult({
          workspaceId: workspace.id,
          outreachId: existing.id,
          subject: revised.subject,
          draftMessage: revised.draftMessage,
          rejectionNote: payload.rejectionNote,
          nextRevisionCount,
        });

        if (!saved) {
          throw new AppError(
            409,
            'ALREADY_PROCESSED',
            'Draf sudah diproses oleh aksi lain saat revisi berlangsung.',
          );
        }

        res.status(200).json({
          status: 'REGENERATED',
          approval_status: 'PENDING_APPROVAL',
          revision_count: nextRevisionCount,
          subject: revised.subject,
          draft_message: revised.draftMessage,
        });
        return;
      }

      const rejected = await deps.markRejected({
        workspaceId: workspace.id,
        outreachId: existing.id,
        rejectionNote: payload.rejectionNote,
      });

      if (!rejected) {
        throw new AppError(
          409,
          'ALREADY_PROCESSED',
          'Draf ini sudah diproses oleh aksi lain.',
        );
      }

      res.status(200).json({
        status: 'REJECTED',
        approval_status: 'REJECTED',
        revision_count: existing.revision_count,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
