import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from './env.js';

test('parseEnv applies safe defaults when optional secrets are omitted or blank', () => {
  const env = parseEnv({
    SUPABASE_URL: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    RESEND_API_KEY: '',
    BYOK_ENCRYPTION_KEY: '',
  });

  assert.equal(env.PORT, 4000);
  assert.deepEqual(env.FRONTEND_ORIGINS, ['http://localhost:5173']);
  assert.equal(env.DAILY_COST_CAP_IDR, 20000);
  assert.equal(env.SUPABASE_URL, undefined);
  assert.equal(env.RESEND_API_KEY, undefined);
  assert.equal(env.BYOK_ENCRYPTION_KEY, undefined);
});

test('parseEnv parses comma-separated FRONTEND_ORIGIN list', () => {
  const env = parseEnv({
    FRONTEND_ORIGIN: 'http://localhost:5173, https://temuinrekan.vercel.app ',
  });

  assert.deepEqual(env.FRONTEND_ORIGINS, [
    'http://localhost:5173',
    'https://temuinrekan.vercel.app',
  ]);
});

test('parseEnv rejects invalid PORT values', () => {
  assert.throws(() => parseEnv({ PORT: 'abc' }));
  assert.throws(() => parseEnv({ PORT: '70000' }));
});

test('parseEnv validates BYOK_ENCRYPTION_KEY as 64-char hex when provided', () => {
  assert.throws(() => parseEnv({ BYOK_ENCRYPTION_KEY: 'short-key' }));
  const validHex = 'a1b2c3d4'.repeat(8);
  const env = parseEnv({ BYOK_ENCRYPTION_KEY: validHex });
  assert.equal(env.BYOK_ENCRYPTION_KEY, validHex);
});

test('parseEnv rejects malformed SUPABASE_URL when provided', () => {
  assert.throws(() => parseEnv({ SUPABASE_URL: 'not-a-valid-url' }));
});

