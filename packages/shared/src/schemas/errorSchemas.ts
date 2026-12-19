import { z } from 'zod';

export const API_ERROR_CODES = [
  'VALIDATION_ERROR',
  'MAX_REVISIONS_EXCEEDED',
  'UNAUTHORIZED',
  'BYOK_INVALID_KEY',
  'NOT_FOUND',
  'ALREADY_PROCESSED',
  'RATE_LIMIT_EXCEEDED',
  'INTERNAL_ERROR',
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorPayloadSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    action: z.string().optional(),
  }),
});
export type ApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('temuinrekan-api'),
  timestamp: z.string().datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

