import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const ALGORITHM = 'aes-256-gcm' as const;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const HEX_KEY_REGEX = /^[0-9a-fA-F]{64}$/;

function resolveKeyBuffer(hexKey: string | undefined = env.BYOK_ENCRYPTION_KEY): Buffer {
  if (!hexKey || !HEX_KEY_REGEX.test(hexKey)) {
    throw new AppError(
      500,
      'INTERNAL_ERROR',
      'BYOK_ENCRYPTION_KEY tidak valid atau belum dikonfigurasi (wajib 64 karakter hex / 32 byte).',
    );
  }
  return Buffer.from(hexKey, 'hex');
}

export function encryptApiKey(plaintext: string, hexKey?: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new AppError(400, 'VALIDATION_ERROR', 'API Key BYOK tidak boleh kosong.');
  }

  const key = resolveKeyBuffer(hexKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });

  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptApiKey(payload: string, hexKey?: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Format kunci BYOK terenkripsi tidak valid.');
  }

  const iv = Buffer.from(parts[0], 'base64');
  const authTag = Buffer.from(parts[1], 'base64');
  const ciphertext = Buffer.from(parts[2], 'base64');

  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES || ciphertext.length === 0) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Metadata enkripsi BYOK rusak atau tidak lengkap.');
  }

  const key = resolveKeyBuffer(hexKey);
  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    throw new AppError(
      500,
      'INTERNAL_ERROR',
      'Gagal mendekripsi kunci BYOK. Periksa BYOK_ENCRYPTION_KEY server.',
    );
  }
}

export function maskApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return '';
  }
  if (trimmed.length <= 4) {
    return '•••••';
  }
  if (trimmed.length <= 8) {
    return `•••••${trimmed.slice(-2)}`;
  }

  const prefix = trimmed.slice(0, 3);
  const suffix = trimmed.slice(-4);
  return `${prefix}•••••${suffix}`;
}
