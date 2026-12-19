import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DAILY_COST_CAP_IDR } from '@temuinrekan/shared';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalHexKey32 = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'BYOK_ENCRYPTION_KEY harus berupa 64 karakter hex (32 byte).')
    .optional(),
);

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  SUPABASE_URL: optionalUrl,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  DEEPSEEK_API_KEY: optionalString,
  GEMINI_API_KEY: optionalString,
  GOOGLE_PLACES_API_KEY: optionalString,
  BYOK_ENCRYPTION_KEY: optionalHexKey32,
  DAILY_COST_CAP_IDR: z.coerce.number().nonnegative().default(DEFAULT_DAILY_COST_CAP_IDR),
  RESEND_API_KEY: optionalString,
  RESEND_FROM_EMAIL: z
    .string()
    .default('TemuinRekan Sandbox <onboarding@resend.dev>'),
});

export type AppEnv = Omit<z.infer<typeof EnvSchema>, 'FRONTEND_ORIGIN'> & {
  FRONTEND_ORIGINS: string[];
};

export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const parsed = EnvSchema.parse(raw);
  const origins = parsed.FRONTEND_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    NODE_ENV: parsed.NODE_ENV,
    PORT: parsed.PORT,
    FRONTEND_ORIGINS: origins.length > 0 ? origins : ['http://localhost:5173'],
    SUPABASE_URL: parsed.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: parsed.SUPABASE_SERVICE_ROLE_KEY,
    DEEPSEEK_API_KEY: parsed.DEEPSEEK_API_KEY,
    GEMINI_API_KEY: parsed.GEMINI_API_KEY,
    GOOGLE_PLACES_API_KEY: parsed.GOOGLE_PLACES_API_KEY,
    BYOK_ENCRYPTION_KEY: parsed.BYOK_ENCRYPTION_KEY,
    DAILY_COST_CAP_IDR: parsed.DAILY_COST_CAP_IDR,
    RESEND_API_KEY: parsed.RESEND_API_KEY,
    RESEND_FROM_EMAIL: parsed.RESEND_FROM_EMAIL,
  };
}

export const env = parseEnv(process.env);

