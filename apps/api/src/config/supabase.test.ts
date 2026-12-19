import assert from 'node:assert/strict';
import test from 'node:test';
import { createSupabaseAdminClient, requireSupabaseAdmin } from './supabase.js';

test('createSupabaseAdminClient returns null when credentials are missing', () => {
  const client = createSupabaseAdminClient({
    supabaseUrl: undefined,
    supabaseServiceRoleKey: undefined,
  });

  assert.equal(client, null);
});

test('createSupabaseAdminClient returns client when credentials are provided', () => {
  const client = createSupabaseAdminClient({
    supabaseUrl: 'https://example.supabase.co',
    supabaseServiceRoleKey: 'service-role-secret',
  });

  assert.notEqual(client, null);
});

test('requireSupabaseAdmin throws AppError when client is unconfigured', () => {
  assert.throws(
    () => requireSupabaseAdmin(null),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      return 'code' in err && err.code === 'INTERNAL_ERROR';
    },
  );
});

