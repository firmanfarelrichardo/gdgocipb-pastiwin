import { z } from 'zod';
import {
  DataSourceSchema,
  DocModeSchema,
  DynamicRubricSchema,
  RunStatusSchema,
} from './rubricAuditSchemas.js';
import { ModelSourceSchema } from './workspaceSchemas.js';

export const SSE_EVENT_TYPES = [
  'RUBRIC_CREATED',
  'TOOL_CALL',
  'LEAD_AUDITED',
  'DOC_READY',
  'DRAFT_STAGED',
  'COMPLETE',
  'ERROR',
] as const;

export const SseEventTypeSchema = z.enum(SSE_EVENT_TYPES);
export type SseEventType = z.infer<typeof SseEventTypeSchema>;

export const SseAgentEventSchema = z.object({
  type: SseEventTypeSchema,
  timestamp: z.string(),
  agent: z.string().optional(),
  tool: z.string().optional(),
  status: z.enum(['running', 'done', 'warning', 'error']).optional(),
  payload: z.record(z.string(), z.unknown()),
});
export type SseAgentEvent = z.infer<typeof SseAgentEventSchema>;

export const AgentRunReplayResponseSchema = z.object({
  run: z.object({
    id: z.string().min(1),
    workspace_id: z.string().min(1),
    goal_prompt: z.string(),
    dynamic_rubric_json: DynamicRubricSchema.nullable(),
    score_threshold: z.number().int().min(50).max(90),
    doc_mode: DocModeSchema,
    subtasks_json: z.array(z.string()),
    tool_trace_json: z.array(SseAgentEventSchema),
    token_usage_json: z.record(z.string(), z.unknown()),
    estimated_cost_idr: z.coerce.number().nonnegative(),
    model_source: ModelSourceSchema,
    model_used: z.string(),
    data_source: DataSourceSchema,
    duration_ms: z.number().int().nonnegative().nullable(),
    status: RunStatusSchema,
    created_at: z.string(),
  }),
});
export type AgentRunReplayResponse = z.infer<typeof AgentRunReplayResponseSchema>;
