import { z } from 'zod';
import {
  ApprovalStatusSchema,
  DocModeSchema,
  OutreachChannelSchema,
} from './rubricAuditSchemas.js';

// 1. Skema Output Dokumen (Agent 2 — AGENT_SPEC.md v1.1)
export const FilledDocxVariablesSchema = z.object({
  variables: z.record(z.string().min(1), z.string().min(1)),
});
export type FilledDocxVariables = z.infer<typeof FilledDocxVariablesSchema>;

function normalizeProposalTier(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const lower = value.trim().toLowerCase();
  if (lower.includes('enterprise')) return 'Enterprise';
  if (lower.includes('basic')) return 'Basic';
  if (lower === 'pro' || /\bpro\b/.test(lower) || lower.startsWith('pro ')) return 'Pro';
  return value.trim();
}

function normalizePositiveIntIdr(value: unknown): unknown {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const digits = value.replace(/[^\d]/g, '');
    if (digits.length > 0) {
      return Number.parseInt(digits, 10);
    }
  }
  return value;
}

export const AiProposalTierSchema = z.preprocess(
  normalizeProposalTier,
  z.enum(['Basic', 'Pro', 'Enterprise']),
);
export type AiProposalTier = z.infer<typeof AiProposalTierSchema>;

export const AiProposalPackageSchema = z.object({
  tier: AiProposalTierSchema,
  name: z.string().min(2),
  price_idr: z.preprocess(normalizePositiveIntIdr, z.number().int().positive()),
  deliverables: z.array(z.string().min(3)).min(2),
});
export type AiProposalPackage = z.infer<typeof AiProposalPackageSchema>;

export const AiProposalFeatureBenefitSchema = z.object({
  feature: z.string().min(3),
  benefit: z.string().min(3),
});
export type AiProposalFeatureBenefit = z.infer<typeof AiProposalFeatureBenefitSchema>;

export const AiProposalScheduleItemSchema = z.object({
  phase: z.string().min(2),
  timeline: z.string().min(2),
  deliverable: z.string().min(3),
});
export type AiProposalScheduleItem = z.infer<typeof AiProposalScheduleItemSchema>;

export const AiProposalContentSchema = z.object({
  proposal_title: z.string().min(5),
  executive_summary: z.string().min(20).optional(),
  understanding_of_need: z.string().min(20).optional(),
  solution_overview: z.string().min(20).optional(),
  identified_gaps: z.array(z.string().min(5)).min(2).max(4),
  proposed_solutions: z.array(z.string().min(5)).min(2).max(4),
  feature_benefits: z.array(AiProposalFeatureBenefitSchema).min(2).max(6).optional(),
  packages: z.array(AiProposalPackageSchema).length(3),
  recommended_tier: AiProposalTierSchema,
  proposed_schedule: z.array(AiProposalScheduleItemSchema).min(2).max(5).optional(),
  terms_and_conditions: z.array(z.string().min(5)).min(2).max(5).optional(),
  closing_statement: z.string().min(20).optional(),
});
export type AiProposalContent = z.infer<typeof AiProposalContentSchema>;

// 2. Skema Draf Outreach (Agent 3 — AGENT_SPEC.md v1.1)
export const OutreachDraftSchema = z.object({
  subject: z.string().min(3).max(160).nullable(),
  message_body: z.string().min(30).max(900),
});
export type OutreachDraft = z.infer<typeof OutreachDraftSchema>;

// 3. DTO Upload Dokumen (POST /api/documents/upload)
export const UploadedDocTypeSchema = z.enum(['UPLOADED_PDF', 'FILLED_DOCX']);
export type UploadedDocType = z.infer<typeof UploadedDocTypeSchema>;

export const UploadDocumentResponseSchema = z.object({
  uploadedDocId: z.string().min(1),
  fileName: z.string().min(1),
  docType: UploadedDocTypeSchema,
  detectedPlaceholders: z.array(z.string()),
  fileUrl: z.string().min(1),
});
export type UploadDocumentResponse = z.infer<typeof UploadDocumentResponseSchema>;

// 4. DTO Proposals (/api/proposals/*)
export const ProposalListQuerySchema = z.object({
  docMode: DocModeSchema.optional(),
});
export type ProposalListQuery = z.infer<typeof ProposalListQuerySchema>;

export const PhoneTypeSchema = z.enum(['MOBILE_WA', 'LANDLINE', 'MISSING']);
export type PhoneTypeDto = z.infer<typeof PhoneTypeSchema>;

export const EmailTargetModeSchema = z.enum(['TEST_EMAIL', 'LEAD_EMAIL', 'SKIP']);
export type EmailTargetMode = z.infer<typeof EmailTargetModeSchema>;

export const ProposalLeadMetaSchema = z.object({
  id: z.string().min(1),
  company_name: z.string(),
  category: z.string(),
  city: z.string(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  office_phone: z.string().nullable().optional(),
  whatsapp_number: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  pic_name: z.string().nullable().optional(),
  phone_type: PhoneTypeSchema.optional(),
  qualification_score: z.number().int().min(0).max(100).optional(),
  status: z.string().optional(),
});
export type ProposalLeadMeta = z.infer<typeof ProposalLeadMetaSchema>;

export const ProposalListItemSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  lead_id: z.string().min(1),
  doc_mode: DocModeSchema,
  template_variables_json: z.record(z.string(), z.unknown()).nullable(),
  structured_content_json: z.record(z.string(), z.unknown()).nullable(),
  file_url: z.string().min(1),
  file_mime_type: z.string().min(1),
  file_name: z.string().min(1),
  created_at: z.string(),
  lead: ProposalLeadMetaSchema.nullable(),
});
export type ProposalListItem = z.infer<typeof ProposalListItemSchema>;

export const ProposalDetailResponseSchema = z.object({
  proposal: ProposalListItemSchema,
  extracted_text: z.string().nullable().optional(),
});
export type ProposalDetailResponse = z.infer<typeof ProposalDetailResponseSchema>;

// 5. DTO Outreach & Batch Human Approval Gate (/api/outreach/*)
export const TestEmailStatusSchema = z.enum([
  'SENT_VIA_RESEND',
  'SIMULATED_EMAIL_LOGGED',
  'SKIPPED',
]);
export type TestEmailStatus = z.infer<typeof TestEmailStatusSchema>;

export const OutreachQueueItemSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  lead_id: z.string().min(1),
  proposal_id: z.string().min(1),
  channel: OutreachChannelSchema,
  subject: z.string().nullable(),
  draft_message: z.string(),
  approval_status: ApprovalStatusSchema,
  revision_count: z.number().int().min(0).max(2),
  rejection_note: z.string().nullable(),
  approved_by: z.string().nullable(),
  sent_at: z.string().nullable(),
  sandbox_payload_json: z.record(z.string(), z.unknown()).nullable(),
  created_at: z.string(),
  updated_at: z.string().optional(),
  lead: ProposalLeadMetaSchema.nullable(),
  proposal: z
    .object({
      id: z.string().min(1),
      doc_mode: DocModeSchema,
      file_url: z.string(),
      file_mime_type: z.string(),
      file_name: z.string(),
    })
    .nullable(),
});
export type OutreachQueueItem = z.infer<typeof OutreachQueueItemSchema>;

export const UpdateOutreachRequestSchema = z.object({
  draft_message: z
    .string()
    .trim()
    .min(10, 'Isi pesan minimal 10 karakter.')
    .max(3000, 'Isi pesan maksimal 3000 karakter.'),
  subject: z.string().trim().max(200).nullable().optional(),
});
export type UpdateOutreachRequest = z.infer<typeof UpdateOutreachRequestSchema>;

export const ApproveOutreachRequestSchema = z.object({
  sendToTestEmail: z.boolean().optional().default(false),
  emailTargetMode: EmailTargetModeSchema.optional(),
});
export type ApproveOutreachRequest = z.infer<typeof ApproveOutreachRequestSchema>;

export const BatchApproveOutreachRequestSchema = z.object({
  outreachIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Pilih minimal 1 draf untuk disetujui.')
    .max(50, 'Maksimal 50 draf per batch.'),
  sendToTestEmail: z.boolean().optional().default(false),
  emailTargetMode: EmailTargetModeSchema.optional(),
});
export type BatchApproveOutreachRequest = z.infer<typeof BatchApproveOutreachRequestSchema>;

export const ApproveResultItemSchema = z.object({
  id: z.string().min(1),
  approval_status: z.literal('SENT'),
  whatsappPreviewUrl: z.string().url().nullable(),
  mailtoUrl: z.string().nullable().optional(),
  gmailComposeUrl: z.string().url().nullable().optional(),
  phoneType: PhoneTypeSchema.optional(),
  sandboxStatus: z.literal('DELIVERED_TO_SANDBOX'),
  testEmailStatus: TestEmailStatusSchema,
});
export type ApproveResultItem = z.infer<typeof ApproveResultItemSchema>;

export const ApproveOutreachResponseSchema = z.object({
  processedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  results: z.array(ApproveResultItemSchema),
});
export type ApproveOutreachResponse = z.infer<typeof ApproveOutreachResponseSchema>;

export const RejectOutreachRequestSchema = z.object({
  rejectionNote: z
    .string()
    .trim()
    .min(5, 'Catatan penolakan atau revisi wajib diisi minimal 5 karakter.')
    .max(1000, 'Catatan penolakan maksimal 1000 karakter.'),
  regenerate: z.boolean().default(false),
});
export type RejectOutreachRequest = z.infer<typeof RejectOutreachRequestSchema>;

export const RejectOutreachResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('REGENERATED'),
    approval_status: z.literal('PENDING_APPROVAL'),
    revision_count: z.number().int().min(1).max(2),
    subject: z.string().nullable(),
    draft_message: z.string(),
  }),
  z.object({
    status: z.literal('REJECTED'),
    approval_status: z.literal('REJECTED'),
    revision_count: z.number().int().min(0).max(2),
  }),
]);
export type RejectOutreachResponse = z.infer<typeof RejectOutreachResponseSchema>;

// 6. DTO Document Studio Phase 2 (POST /api/proposals/generate) & Inline Contact Edit
export const GenerateProposalsRequestSchema = z
  .object({
    leadIds: z
      .array(z.string().trim().min(1))
      .min(1, 'Pilih minimal 1 mitra untuk dibuatkan dokumen.')
      .max(20, 'Maksimal 20 mitra per batch pembuatan dokumen.'),
    docMode: DocModeSchema,
    uploadedDocId: z.string().trim().min(1).nullable().optional(),
    useDefaultTemplate: z.boolean().optional().default(false),
    channels: z
      .array(OutreachChannelSchema)
      .min(1, 'Pilih minimal 1 kanal penawaran (WhatsApp atau Email).')
      .max(2)
      .default(['WHATSAPP']),
    goalContext: z.string().trim().max(1500).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.docMode === 'UPLOADED_PDF' || data.docMode === 'FILLED_DOCX') &&
      !data.uploadedDocId &&
      !data.useDefaultTemplate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['uploadedDocId'],
        message:
          'Untuk mode UPLOADED_PDF atau FILLED_DOCX, wajib menyertakan uploadedDocId atau useDefaultTemplate: true.',
      });
    }
  });
export type GenerateProposalsRequest = z.infer<typeof GenerateProposalsRequestSchema>;

export const GenerateProposalsItemResultSchema = z.object({
  leadId: z.string().min(1),
  companyName: z.string(),
  status: z.enum(['GENERATED', 'FAILED']),
  proposalId: z.string().optional(),
  outreachIds: z.array(z.string()).default([]),
  error: z.string().optional(),
});
export type GenerateProposalsItemResult = z.infer<typeof GenerateProposalsItemResultSchema>;

export const GenerateProposalsResponseSchema = z.object({
  generatedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  stagedOutreachCount: z.number().int().nonnegative(),
  results: z.array(GenerateProposalsItemResultSchema),
});
export type GenerateProposalsResponse = z.infer<typeof GenerateProposalsResponseSchema>;

const optionalNullableContactField = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(1).max(120).nullable().optional(),
);

const optionalNullableContactEmail = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().email('Format email mitra tidak valid.').nullable().optional(),
);

export const UpdateLeadContactRequestSchema = z.object({
  whatsapp_number: optionalNullableContactField,
  office_phone: optionalNullableContactField,
  email: optionalNullableContactEmail,
  pic_name: optionalNullableContactField,
});
export type UpdateLeadContactRequest = z.infer<typeof UpdateLeadContactRequestSchema>;
