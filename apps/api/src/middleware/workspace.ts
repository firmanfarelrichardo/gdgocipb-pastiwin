import {
  WORKSPACE_HEADER,
  WORKSPACE_STORAGE_KEY,
  type BusinessContext,
  type ByokProvider,
  type ChatPersonaConfig,
  type WorkspacePublic,
} from '@temuinrekan/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { requireSupabaseAdmin } from '../config/supabase.js';
import {
  normalizeBusinessContext,
  normalizeChatPersonaConfig,
} from '../lib/businessContextPrompt.js';
import { decryptApiKey, maskApiKey } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';

export interface WorkspaceRecord {
  id: string;
  user_id: string | null;
  business_name: string;
  business_type: string;
  owner_name: string;
  contact_info: string;
  test_email: string | null;
  business_context_json?: BusinessContext | Record<string, unknown> | null;
  chat_persona_config_json?: ChatPersonaConfig | Record<string, unknown> | null;
  byok_enabled: boolean;
  byok_provider: ByokProvider | null;
  byok_api_key_encrypted: string | null;
  byok_reasoning_model: string | null;
  byok_fast_model: string | null;
  is_demo: boolean;
  created_at?: string;
  updated_at?: string;
}

declare global {
  namespace Express {
    interface Request {
      workspaceId?: string;
      workspace?: WorkspaceRecord;
    }
  }
}

export type WorkspaceLookupFn = (workspaceId: string) => Promise<WorkspaceRecord | null>;

const COOKIE_NAMES = [WORKSPACE_STORAGE_KEY, 'workspace_id'] as const;
const MAX_WORKSPACE_ID_LENGTH = 128;

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const cookies: Record<string, string> = {};
  for (const segment of cookieHeader.split(';')) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = segment.slice(0, eqIndex).trim();
    const rawValue = segment.slice(eqIndex + 1).trim();
    if (!key || !rawValue) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

function sanitizeWorkspaceId(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_WORKSPACE_ID_LENGTH) {
    return null;
  }
  return trimmed;
}

export function extractWorkspaceId(
  req: Request,
  options: { allowQueryParam?: boolean } = {},
): string | null {
  const fromHeader = sanitizeWorkspaceId(req.header(WORKSPACE_HEADER));
  if (fromHeader) {
    return fromHeader;
  }

  const cookies = parseCookieHeader(req.headers.cookie);
  for (const name of COOKIE_NAMES) {
    const fromCookie = sanitizeWorkspaceId(cookies[name]);
    if (fromCookie) {
      return fromCookie;
    }
  }

  if (options.allowQueryParam) {
    const rawQuery = req.query.workspaceId;
    const fromQuery = sanitizeWorkspaceId(Array.isArray(rawQuery) ? rawQuery[0] : rawQuery);
    if (fromQuery) {
      return fromQuery;
    }
  }

  return null;
}

export async function lookupWorkspaceInSupabase(
  workspaceId: string,
): Promise<WorkspaceRecord | null> {
  const supabase = requireSupabaseAdmin();
  const { data, error } = await supabase
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .maybeSingle();

  if (error) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memverifikasi sesi workspace.');
  }

  return (data as WorkspaceRecord | null) ?? null;
}

export function toPublicWorkspace(record: WorkspaceRecord, hexKey?: string): WorkspacePublic {
  let maskedKey: string | null = null;
  if (record.byok_api_key_encrypted) {
    try {
      maskedKey = maskApiKey(decryptApiKey(record.byok_api_key_encrypted, hexKey));
    } catch {
      maskedKey = '•••••';
    }
  }

  return {
    id: record.id,
    user_id: record.user_id,
    business_name: record.business_name,
    business_type: record.business_type,
    owner_name: record.owner_name,
    contact_info: record.contact_info,
    test_email: record.test_email,
    business_context_json: normalizeBusinessContext(record.business_context_json),
    chat_persona_config_json: normalizeChatPersonaConfig(record.chat_persona_config_json),
    byok_enabled: record.byok_enabled,
    byok_provider: record.byok_provider,
    byok_api_key_masked: maskedKey,
    byok_reasoning_model: record.byok_reasoning_model,
    byok_fast_model: record.byok_fast_model,
    is_demo: record.is_demo,
    created_at: record.created_at,
    updated_at: record.updated_at,
  };
}

export interface CreateWorkspaceMiddlewareOptions {
  allowQueryParam?: boolean;
  lookupWorkspace?: WorkspaceLookupFn;
}

export function createWorkspaceMiddleware(
  options: CreateWorkspaceMiddlewareOptions = {},
): RequestHandler {
  const allowQueryParam = options.allowQueryParam ?? false;
  const lookupWorkspace = options.lookupWorkspace ?? lookupWorkspaceInSupabase;

  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const workspaceId = extractWorkspaceId(req, { allowQueryParam });
      if (!workspaceId) {
        next(
          new AppError(
            401,
            'UNAUTHORIZED',
            'Header X-Workspace-Id tidak ditemukan. Silakan masuk ulang.',
          ),
        );
        return;
      }

      const workspace = await lookupWorkspace(workspaceId);
      if (!workspace) {
        next(
          new AppError(
            401,
            'UNAUTHORIZED',
            'Workspace tidak ditemukan atau sesi tidak valid.',
          ),
        );
        return;
      }

      req.workspaceId = workspace.id;
      req.workspace = workspace;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireWorkspace = createWorkspaceMiddleware({ allowQueryParam: false });
export const requireWorkspaceAllowQuery = createWorkspaceMiddleware({ allowQueryParam: true });
