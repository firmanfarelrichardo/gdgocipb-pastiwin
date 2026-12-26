import {
  ApiErrorPayloadSchema,
  WORKSPACE_HEADER,
  WORKSPACE_STORAGE_KEY,
  type ApiErrorCode,
} from '@temuinrekan/shared';
import type { z } from 'zod';

const DEFAULT_API_URL = 'http://localhost:4000';

export function getApiBaseUrl(): string {
  const viteUrl = (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL;
  return (viteUrl || DEFAULT_API_URL).replace(/\/$/, '');
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly action?: string;

  constructor(status: number, code: ApiErrorCode, message: string, action?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.action = action;
  }

  get isUnauthorized(): boolean {
    return this.status === 401 && this.code === 'UNAUTHORIZED';
  }

  get isByokInvalidKey(): boolean {
    return this.status === 401 && this.code === 'BYOK_INVALID_KEY';
  }

  get isRateLimitExceeded(): boolean {
    return this.status === 429 || this.code === 'RATE_LIMIT_EXCEEDED';
  }

  get isAlreadyProcessed(): boolean {
    return this.status === 409 || this.code === 'ALREADY_PROCESSED';
  }

  get isMaxRevisionsExceeded(): boolean {
    return this.code === 'MAX_REVISIONS_EXCEEDED';
  }
}

export function isApiClientError(value: unknown): value is ApiClientError {
  return value instanceof ApiClientError;
}

function fallbackCodeFromStatus(status: number): ApiErrorCode {
  if (status === 400) return 'VALIDATION_ERROR';
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'ALREADY_PROCESSED';
  if (status === 429) return 'RATE_LIMIT_EXCEEDED';
  return 'INTERNAL_ERROR';
}

export function parseApiErrorResponse(status: number, body: unknown): ApiClientError {
  const parsed = ApiErrorPayloadSchema.safeParse(body);
  if (parsed.success) {
    return new ApiClientError(
      status,
      parsed.data.error.code,
      parsed.data.error.message,
      parsed.data.error.action,
    );
  }

  const code = fallbackCodeFromStatus(status);
  const fallbackMessage =
    status === 401
      ? 'Sesi workspace tidak valid atau telah berakhir.'
      : status === 429
        ? 'Batas permintaan atau kuota harian System AI tercapai.'
        : status === 404
          ? 'Data atau endpoint tidak ditemukan.'
          : `Permintaan gagal dengan status HTTP ${status}.`;

  return new ApiClientError(status, code, fallbackMessage);
}

export function getStoredWorkspaceId(): string | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }
  try {
    const value = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredWorkspaceId(workspaceId: string | null): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    if (workspaceId && workspaceId.trim().length > 0) {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId.trim());
    } else {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or restricted-mode errors in embedded contexts.
  }
}

export function buildApiUrl(path: string, baseUrl: string = getApiBaseUrl()): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl.replace(/\/$/, '')}${normalizedPath}`;
}

export function buildWorkspaceUrl(
  path: string,
  workspaceId: string | null = getStoredWorkspaceId(),
  baseUrl: string = getApiBaseUrl(),
): string {
  const url = buildApiUrl(path, baseUrl);
  if (!workspaceId) {
    return url;
  }
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}workspaceId=${encodeURIComponent(workspaceId)}`;
}

export interface ApiFetchOptions<T = unknown>
  extends Omit<RequestInit, 'body'> {
  body?: BodyInit | Record<string, unknown> | unknown[] | null;
  workspaceId?: string | null;
  baseUrl?: string;
  schema?: z.ZodType<T, z.ZodTypeDef, unknown>;
  fetchImpl?: typeof fetch;
}

function isRawBodyInit(value: unknown): value is BodyInit {
  return (
    typeof value === 'string' ||
    value instanceof FormData ||
    value instanceof URLSearchParams ||
    value instanceof Blob ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  );
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions<T> = {}): Promise<T> {
  const {
    body,
    workspaceId = getStoredWorkspaceId(),
    baseUrl = getApiBaseUrl(),
    schema,
    fetchImpl = fetch,
    headers: initHeaders,
    ...rest
  } = options;

  const headers = new Headers(initHeaders);
  if (workspaceId && !headers.has(WORKSPACE_HEADER)) {
    headers.set(WORKSPACE_HEADER, workspaceId);
  }

  let preparedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (isRawBodyInit(body)) {
      preparedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      preparedBody = JSON.stringify(body);
    }
  }

  let response: Response;
  try {
    response = await fetchImpl(buildApiUrl(path, baseUrl), {
      ...rest,
      headers,
      body: preparedBody,
    });
  } catch {
    throw new ApiClientError(
      0,
      'INTERNAL_ERROR',
      'Tidak dapat terhubung ke server API. Periksa koneksi atau status server.',
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw parseApiErrorResponse(response.status, payload);
  }

  if (schema) {
    return schema.parse(payload);
  }

  return payload as T;
}
