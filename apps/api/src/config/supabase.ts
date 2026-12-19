import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../lib/errors.js';
import { env } from './env.js';

export interface SupabaseConfigInput {
  supabaseUrl: string | undefined;
  supabaseServiceRoleKey: string | undefined;
}

export function createSupabaseAdminClient(input: SupabaseConfigInput): SupabaseClient | null {
  if (!input.supabaseUrl || !input.supabaseServiceRoleKey) {
    return null;
  }

  return createClient(input.supabaseUrl, input.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export const supabaseAdmin = createSupabaseAdminClient({
  supabaseUrl: env.SUPABASE_URL,
  supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
});

export function requireSupabaseAdmin(client: SupabaseClient | null = supabaseAdmin): SupabaseClient {
  if (!client) {
    throw new AppError(
      500,
      'INTERNAL_ERROR',
      'Konfigurasi Supabase belum lengkap. Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY pada apps/api/.env.',
    );
  }
  return client;
}

