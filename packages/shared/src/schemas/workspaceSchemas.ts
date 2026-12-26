import { z } from 'zod';
import { BYOK_PROVIDERS } from '../constants.js';
import {
  BusinessContextSchema,
  ChatPersonaConfigSchema,
} from './businessContextSchemas.js';

export const ByokProviderSchema = z.enum(BYOK_PROVIDERS);
export type ByokProvider = z.infer<typeof ByokProviderSchema>;

export const ModelSourceSchema = z.enum(['SYSTEM', 'BYOK']);
export type ModelSource = z.infer<typeof ModelSourceSchema>;

export const WorkspacePublicSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().uuid().nullable().optional(),
  business_name: z.string().min(1),
  business_type: z.string().min(1),
  owner_name: z.string().min(1),
  contact_info: z.string().min(1),
  test_email: z.string().email().nullable(),
  business_context_json: BusinessContextSchema.optional(),
  chat_persona_config_json: ChatPersonaConfigSchema.optional(),
  byok_enabled: z.boolean(),
  byok_provider: ByokProviderSchema.nullable(),
  byok_api_key_masked: z.string().nullable(),
  byok_reasoning_model: z.string().nullable(),
  byok_fast_model: z.string().nullable(),
  is_demo: z.boolean(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});
export type WorkspacePublic = z.infer<typeof WorkspacePublicSchema>;

export const WorkspaceAuthSessionResponseSchema = z.object({
  workspaceId: z.string().min(1),
  workspace: z.object({
    id: z.string().min(1).optional(),
    business_name: z.string().min(1),
    business_type: z.string().optional(),
    owner_name: z.string().optional(),
    contact_info: z.string().optional(),
    test_email: z.string().email().nullable().optional(),
    business_context_json: BusinessContextSchema.optional(),
    chat_persona_config_json: ChatPersonaConfigSchema.optional(),
    byok_enabled: z.boolean(),
    byok_provider: ByokProviderSchema.nullable().optional(),
    byok_api_key_masked: z.string().nullable().optional(),
    byok_reasoning_model: z.string().nullable().optional(),
    byok_fast_model: z.string().nullable().optional(),
    is_demo: z.boolean().optional(),
  }),
});
export type WorkspaceAuthSessionResponse = z.infer<typeof WorkspaceAuthSessionResponseSchema>;

export const AuthLoginRequestSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});
export type AuthLoginRequest = z.infer<typeof AuthLoginRequestSchema>;

export const AuthRegisterRequestSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.'),
  business_name: z.string().trim().min(2, 'Nama bisnis minimal 2 karakter.').max(120).optional(),
});
export type AuthRegisterRequest = z.infer<typeof AuthRegisterRequestSchema>;

const optionalNullableEmail = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().email('Format email uji tidak valid.').nullable().optional(),
);

const optionalNullableText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(1).max(160).nullable().optional(),
);

export const UpdateWorkspaceSettingsRequestSchema = z.object({
  business_name: z.string().trim().min(2).max(120).optional(),
  business_type: z.string().trim().min(2).max(120).optional(),
  owner_name: z.string().trim().min(2).max(120).optional(),
  contact_info: z.string().trim().min(3).max(200).optional(),
  test_email: optionalNullableEmail,
  business_context_json: BusinessContextSchema.partial().optional(),
  chat_persona_config_json: ChatPersonaConfigSchema.partial().optional(),
  byok_enabled: z.boolean().optional(),
  byok_provider: ByokProviderSchema.nullable().optional(),
  byok_api_key: z.string().trim().min(8).max(256).optional(),
  byok_reasoning_model: optionalNullableText,
  byok_fast_model: optionalNullableText,
});
export type UpdateWorkspaceSettingsRequest = z.infer<typeof UpdateWorkspaceSettingsRequestSchema>;

export const WorkspaceSettingsResponseSchema = z.object({
  workspace: WorkspacePublicSchema,
});
export type WorkspaceSettingsResponse = z.infer<typeof WorkspaceSettingsResponseSchema>;

export const TestLlmRequestSchema = z.object({
  provider: ByokProviderSchema,
  apiKey: z.string().trim().min(8, 'API key minimal 8 karakter.'),
  model: z.string().trim().min(2, 'Nama model wajib diisi.'),
});
export type TestLlmRequest = z.infer<typeof TestLlmRequestSchema>;

export const TestLlmResponseSchema = z.object({
  valid: z.boolean(),
  latencyMs: z.number().nonnegative(),
  supportsJson: z.boolean(),
});
export type TestLlmResponse = z.infer<typeof TestLlmResponseSchema>;

export const WorkspaceResetResponseSchema = z.object({
  reset: z.literal(true),
  seededLeads: z.number().int().nonnegative(),
});
export type WorkspaceResetResponse = z.infer<typeof WorkspaceResetResponseSchema>;

export const WorkspaceSummaryRunSchema = z.object({
  id: z.string().min(1),
  goal_prompt: z.string(),
  doc_mode: z.enum(['UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF']),
  model_source: ModelSourceSchema,
  model_used: z.string(),
  data_source: z.enum(['GOOGLE_PLACES', 'SIMULATED_FALLBACK', 'CUSTOM_INPUT']),
  estimated_cost_idr: z.coerce.number().nonnegative(),
  duration_ms: z.number().int().nonnegative().nullable(),
  status: z.enum(['RUNNING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED']),
  created_at: z.string(),
});
export type WorkspaceSummaryRun = z.infer<typeof WorkspaceSummaryRunSchema>;

export const WorkspaceSummaryResponseSchema = z.object({
  counts: z.object({
    totalLeads: z.number().int().nonnegative(),
    qualifiedLeads: z.number().int().nonnegative(),
    shortlistedLeads: z.number().int().nonnegative().optional().default(0),
    readyProposals: z.number().int().nonnegative(),
    pendingApprovals: z.number().int().nonnegative(),
    contactedLeads: z.number().int().nonnegative(),
  }),
  aiConfig: z.object({
    modelSource: ModelSourceSchema,
    byokEnabled: z.boolean(),
    dailyCostUsedIdr: z.coerce.number().nonnegative(),
    dailyCostCapIdr: z.coerce.number().nonnegative(),
  }),
  recentRuns: z.array(WorkspaceSummaryRunSchema),
});
export type WorkspaceSummaryResponse = z.infer<typeof WorkspaceSummaryResponseSchema>;
