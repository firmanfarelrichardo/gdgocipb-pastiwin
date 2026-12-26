import { z } from 'zod';
import { DEFAULT_SCORE_THRESHOLD, MAX_SCORE_THRESHOLD, MIN_SCORE_THRESHOLD } from '../constants.js';
import { ModelSourceSchema } from './workspaceSchemas.js';

export const DocModeSchema = z.enum(['UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF']);
export type DocMode = z.infer<typeof DocModeSchema>;

export const OutreachChannelSchema = z.enum(['WHATSAPP', 'EMAIL']);
export type OutreachChannel = z.infer<typeof OutreachChannelSchema>;

export const DataSourceSchema = z.enum(['GOOGLE_PLACES', 'SIMULATED_FALLBACK', 'CUSTOM_INPUT']);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const LeadStatusSchema = z.enum([
  'NEW',
  'QUALIFIED',
  'SHORTLISTED',
  'REJECTED_BY_USER',
  'DISQUALIFIED',
  'DOC_READY',
  'CONTACTED',
  'FAILED',
]);
export type LeadStatus = z.infer<typeof LeadStatusSchema>;

export const RunStatusSchema = z.enum(['RUNNING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED']);
export type RunStatus = z.infer<typeof RunStatusSchema>;

export const ApprovalStatusSchema = z.enum([
  'PENDING_APPROVAL',
  'APPROVED',
  'SENT',
  'REJECTED',
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

// 1. Dynamic Qualification Rubric (Orchestrator — Discriminated Union)
export const HardFilterFieldSchema = z.enum([
  'business_status',
  'has_contact',
  'city_match',
  'min_rating',
]);
export type HardFilterField = z.infer<typeof HardFilterFieldSchema>;

export const HardFilterSchema = z.object({
  field: HardFilterFieldSchema,
  expected: z.string().min(1),
  reason: z.string().min(1),
});
export type HardFilter = z.infer<typeof HardFilterSchema>;

export const RubricCriterionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['NUMERIC_RULE', 'SEMANTIC_LLM']),
  description: z.string().min(1),
  weight: z.number().int().min(5).max(60),
});
export type RubricCriterion = z.infer<typeof RubricCriterionSchema>;

export const InvalidDynamicRubricSchema = z.object({
  is_valid_b2b_request: z.literal(false),
  rejection_reason: z.string().min(5),
});
export type InvalidDynamicRubric = z.infer<typeof InvalidDynamicRubricSchema>;

export const ValidDynamicRubricSchema = z.object({
  is_valid_b2b_request: z.literal(true),
  rejection_reason: z.null(),
  search_query: z.string().min(3),
  target_city: z.string().min(2),
  hard_filters: z.array(HardFilterSchema),
  weighted_criteria: z
    .array(RubricCriterionSchema)
    .min(3)
    .max(5)
    .refine(
      (items) => items.reduce((acc, item) => acc + item.weight, 0) === 100,
      { message: 'Total bobot weighted_criteria wajib tepat 100 poin.' },
    ),
  subtasks: z.array(z.string().min(1)).min(3).max(6),
});
export type ValidDynamicRubric = z.infer<typeof ValidDynamicRubricSchema>;

export const DynamicRubricSchema = z.discriminatedUnion('is_valid_b2b_request', [
  InvalidDynamicRubricSchema,
  ValidDynamicRubricSchema,
]);
export type DynamicRubric = z.infer<typeof DynamicRubricSchema>;

// 2. Partner Evaluation (Agent 1: Prospect & Auditor)
export const CriterionScoreSchema = z.object({
  criterion_id: z.string().min(1),
  criterion_name: z.string().min(1),
  max_weight: z.number().int().min(0),
  awarded_score: z.number().int().min(0),
  evidence: z.string().min(10, 'Wajib menyertakan bukti kutipan dari data bisnis.'),
});
export type CriterionScore = z.infer<typeof CriterionScoreSchema>;

export const PartnerAuditSchema = z.object({
  passed_hard_filters: z.boolean(),
  failed_filter_reason: z.string().nullable(),
  criteria_scores: z.array(CriterionScoreSchema),
  executive_summary: z.string().min(20),
  recommended_angle: z.string().min(15),
  identified_problems: z.array(z.string().min(5)).max(4).optional(),
  our_solutions: z.array(z.string().min(5)).max(4).optional(),
  collaboration_value: z.string().min(10).optional(),
});
export type PartnerAudit = z.infer<typeof PartnerAuditSchema>;

// 3. API Request & Response Contracts for Dev 2 Routes (/api/agents/* and /api/leads/*)
export const RunAgentRequestSchema = z
  .object({
    goalPrompt: z
      .string()
      .trim()
      .min(5, 'Target mitra bisnis minimal 5 karakter.')
      .max(1500, 'Prompt maksimal 1500 karakter.'),
    scoreThreshold: z
      .number()
      .int()
      .min(MIN_SCORE_THRESHOLD)
      .max(MAX_SCORE_THRESHOLD)
      .default(DEFAULT_SCORE_THRESHOLD),
    docMode: DocModeSchema,
    uploadedDocId: z.string().trim().min(1).nullable().optional(),
    useDefaultTemplate: z.boolean().optional().default(false),
    channel: OutreachChannelSchema.default('WHATSAPP'),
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
export type RunAgentRequest = z.infer<typeof RunAgentRequestSchema>;

export const RunAgentAcceptedResponseSchema = z.object({
  runId: z.string().min(1),
  status: z.literal('RUNNING'),
});
export type RunAgentAcceptedResponse = z.infer<typeof RunAgentAcceptedResponseSchema>;

const optionalNullableString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(1).nullable().optional(),
);

export const CustomLeadRequestSchema = z.object({
  company_name: z.string().trim().min(2, 'Nama perusahaan minimal 2 karakter.').max(160),
  category: z.string().trim().min(2, 'Kategori bisnis wajib diisi.').max(120),
  city: z.string().trim().min(2, 'Kota/wilayah wajib diisi.').max(120),
  address: optionalNullableString,
  rating: z.coerce.number().min(0).max(5).nullable().optional(),
  reviews_count: z.coerce.number().int().min(0).nullable().optional(),
  phone: optionalNullableString,
  website: optionalNullableString,
  notes: optionalNullableString,
  goalPrompt: z.string().trim().min(5, 'Tujuan pencarian minimal 5 karakter.').max(1500),
  docMode: DocModeSchema.default('AI_PDF'),
  scoreThreshold: z
    .number()
    .int()
    .min(MIN_SCORE_THRESHOLD)
    .max(MAX_SCORE_THRESHOLD)
    .default(DEFAULT_SCORE_THRESHOLD),
  channel: OutreachChannelSchema.default('WHATSAPP'),
  uploadedDocId: z.string().trim().min(1).nullable().optional(),
  useDefaultTemplate: z.boolean().optional().default(true),
});
export type CustomLeadRequest = z.infer<typeof CustomLeadRequestSchema>;

export const CustomLeadAcceptedResponseSchema = z.object({
  runId: z.string().min(1),
  leadId: z.string().min(1),
});
export type CustomLeadAcceptedResponse = z.infer<typeof CustomLeadAcceptedResponseSchema>;

export const LeadListQuerySchema = z.object({
  status: LeadStatusSchema.optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  maxScore: z.coerce.number().int().min(0).max(100).optional(),
  dataSource: DataSourceSchema.optional(),
  search: z.string().trim().optional(),
});
export type LeadListQuery = z.infer<typeof LeadListQuerySchema>;

export const LeadProposalSummarySchema = z.object({
  id: z.string().min(1),
  doc_mode: DocModeSchema,
  file_url: z.string(),
  file_mime_type: z.string(),
  created_at: z.string(),
  template_variables_json: z.record(z.string(), z.unknown()).nullable().optional(),
  structured_content_json: z.record(z.string(), z.unknown()).nullable().optional(),
});
export type LeadProposalSummary = z.infer<typeof LeadProposalSummarySchema>;

export const LeadOutreachSummarySchema = z.object({
  id: z.string().min(1),
  proposal_id: z.string().min(1),
  channel: OutreachChannelSchema,
  subject: z.string().nullable(),
  draft_message: z.string(),
  approval_status: ApprovalStatusSchema,
  revision_count: z.number().int().min(0).max(2),
  rejection_note: z.string().nullable().optional(),
  sent_at: z.string().nullable().optional(),
  sandbox_payload_json: z.record(z.string(), z.unknown()).nullable().optional(),
  created_at: z.string().optional(),
});
export type LeadOutreachSummary = z.infer<typeof LeadOutreachSummarySchema>;

export const StoredPartnerAuditSchema = PartnerAuditSchema.partial().passthrough();

export const LeadListItemSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  last_run_id: z.string().nullable(),
  place_id: z.string().nullable(),
  company_name: z.string(),
  category: z.string(),
  city: z.string(),
  address: z.string().nullable(),
  contact_info_json: z.record(z.string(), z.unknown()),
  raw_place_data_json: z.record(z.string(), z.unknown()),
  data_source: DataSourceSchema,
  qualification_score: z.number().int().min(0).max(100),
  rubric_evaluation_json: z.record(z.string(), z.unknown()),
  status: LeadStatusSchema,
  is_custom: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
  latestProposal: LeadProposalSummarySchema.nullable(),
  score_threshold: z.number().int().min(50).max(90).optional(),
});
export type LeadListItem = z.infer<typeof LeadListItemSchema>;

export const LeadDetailResponseSchema = z.object({
  lead: LeadListItemSchema.omit({ latestProposal: true }),
  scoreThreshold: z.number().int().min(50).max(90),
  proposals: z.array(LeadProposalSummarySchema),
  outreach_queue: z.array(LeadOutreachSummarySchema),
});
export type LeadDetailResponse = z.infer<typeof LeadDetailResponseSchema>;

export const AgentRunSummarySchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  goal_prompt: z.string(),
  score_threshold: z.number().int().min(50).max(90),
  doc_mode: DocModeSchema,
  model_source: ModelSourceSchema,
  model_used: z.string(),
  data_source: DataSourceSchema,
  estimated_cost_idr: z.coerce.number().nonnegative(),
  duration_ms: z.number().int().nonnegative().nullable(),
  status: RunStatusSchema,
  created_at: z.string(),
});
export type AgentRunSummary = z.infer<typeof AgentRunSummarySchema>;
