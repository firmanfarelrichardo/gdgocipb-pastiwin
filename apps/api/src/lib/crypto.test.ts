import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptApiKey, encryptApiKey, maskApiKey } from './crypto.js';

const TEST_HEX_KEY = '0123456789abcdef'.repeat(4);
const OTHER_HEX_KEY = 'fedcba9876543210'.repeat(4);

test('encryptApiKey and decryptApiKey round-trip with random 12-byte IV in iv:authTag:ciphertext base64 format', () => {
  const secret = 'sk-proj-test-key-1234567890abcdef8a2f';
  const encryptedA = encryptApiKey(secret, TEST_HEX_KEY);
  const encryptedB = encryptApiKey(secret, TEST_HEX_KEY);

  assert.notEqual(encryptedA, encryptedB);
  assert.equal(encryptedA.includes(secret), false);

  const parts = encryptedA.split(':');
  assert.equal(parts.length, 3);
  assert.equal(Buffer.from(parts[0]!, 'base64').length, 12);
  assert.equal(Buffer.from(parts[1]!, 'base64').length, 16);

  assert.equal(decryptApiKey(encryptedA, TEST_HEX_KEY), secret);
  assert.equal(decryptApiKey(encryptedB, TEST_HEX_KEY), secret);
});

test('decryptApiKey fails closed on tampered ciphertext, wrong key, or malformed payload', () => {
  const encrypted = encryptApiKey('sk-live-secret-9999', TEST_HEX_KEY);
  const [iv, authTag, ciphertext] = encrypted.split(':');
  const tamperedCipher = Buffer.from(ciphertext!, 'base64');
  tamperedCipher[0] = (tamperedCipher[0] ?? 0) ^ 0xff;
  const tampered = `${iv}:${authTag}:${tamperedCipher.toString('base64')}`;

  assert.throws(() => decryptApiKey(tampered, TEST_HEX_KEY));
  assert.throws(() => decryptApiKey(encrypted, OTHER_HEX_KEY));
  assert.throws(() => decryptApiKey('not-a-valid-payload', TEST_HEX_KEY));
  assert.throws(() => decryptApiKey('short:tag:cipher', TEST_HEX_KEY));
});

test('encryptApiKey rejects missing/invalid encryption key and blank plaintext (no fallback secret)', () => {
  assert.throws(() => encryptApiKey('sk-valid-secret-1234', ''));
  assert.throws(() => encryptApiKey('sk-valid-secret-1234', 'too-short-hex'));
  assert.throws(() => encryptApiKey('   ', TEST_HEX_KEY));
});

test('maskApiKey preserves only short prefix + last 4 chars and never leaks full key', () => {
  assert.equal(maskApiKey('sk-proj-12345678908a2f'), 'sk-•••••8a2f');
  assert.equal(maskApiKey('AIzaSyD1234567890abcd'), 'AIz•••••abcd');
  assert.equal(maskApiKey('short12'), '•••••12');
  assert.equal(maskApiKey('abcd'), '•••••');
  assert.equal(maskApiKey(''), '');
});
