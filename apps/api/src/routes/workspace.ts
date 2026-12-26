import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  AuthLoginRequestSchema,
  AuthRegisterRequestSchema,
  DEFAULT_DEMO_BUSINESS_CONTEXT,
  DEFAULT_DEMO_CHAT_PERSONA_CONFIG,
  TestLlmRequestSchema,
  UpdateWorkspaceSettingsRequestSchema,
  WORKSPACE_STORAGE_KEY,
  type TestLlmRequest,
  type TestLlmResponse,
  type WorkspaceSummaryResponse,
  type WorkspaceSummaryRun,
} from '@temuinrekan/shared';
import { Router, type Response } from 'express';
import { env } from '../config/env.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import {
  normalizeBusinessContext,
  normalizeChatPersonaConfig,
} from '../lib/businessContextPrompt.js';
import { encryptApiKey } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';
import { testLlmConnection } from '../lib/llmRouter.js';
import { seedWorkspace, type SeedWorkspaceResult } from '../lib/workspaceSeed.js';
import { queryDailySystemCostIdr } from '../middleware/rateLimit.js';
import {
  createWorkspaceMiddleware,
  lookupWorkspaceInSupabase,
  toPublicWorkspace,
  type WorkspaceLookupFn,
  type WorkspaceRecord,
} from '../middleware/workspace.js';

const DEMO_ACCOUNT_EMAIL = 'juri.demo@temuinrekan.id';

export interface WorkspaceRouteDeps {
  byokEncryptionKey?: string;
  dailyCostCapIdr?: number;
  lookupWorkspace: WorkspaceLookupFn;
  createWorkspace: (record: WorkspaceRecord) => Promise<WorkspaceRecord>;
  findWorkspaceByUserId: (userId: string) => Promise<WorkspaceRecord | null>;
  updateWorkspace: (
    workspaceId: string,
    patch: Partial<WorkspaceRecord>,
  ) => Promise<WorkspaceRecord>;
  seedWorkspace: (workspaceId: string) => Promise<SeedWorkspaceResult>;
  clearWorkspaceData: (workspaceId: string) => Promise<void>;
  getSummary: (workspace: WorkspaceRecord) => Promise<WorkspaceSummaryResponse>;
  registerAuthUser: (input: {
    email: string;
    password: string;
    businessName?: string;
  }) => Promise<{ userId: string; email: string }>;
  loginAuthUser: (input: {
    email: string;
    password: string;
  }) => Promise<{ userId: string; email: string }>;
  testLlm: (input: TestLlmRequest) => Promise<TestLlmResponse>;
}

function generateWorkspaceId(prefix: 'ws_demo' | 'ws_user'): string {
  return `${prefix}_${randomBytes(4).toString('hex')}`;
}

function setWorkspaceCookie(res: Response, workspaceId: string): void {
  res.cookie(WORKSPACE_STORAGE_KEY, workspaceId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function createSupabaseWorkspaceDeps(): WorkspaceRouteDeps {
  return {
    byokEncryptionKey: env.BYOK_ENCRYPTION_KEY,
    dailyCostCapIdr: env.DAILY_COST_CAP_IDR,
    lookupWorkspace: lookupWorkspaceInSupabase,
    async createWorkspace(record) {
      const supabase = requireSupabaseAdmin();
      const baseInsert = {
        id: record.id,
        user_id: record.user_id,
        business_name: record.business_name,
        business_type: record.business_type,
        owner_name: record.owner_name,
        contact_info: record.contact_info,
        test_email: record.test_email,
        byok_enabled: record.byok_enabled,
        byok_provider: record.byok_provider,
        byok_api_key_encrypted: record.byok_api_key_encrypted,
        byok_reasoning_model: record.byok_reasoning_model,
        byok_fast_model: record.byok_fast_model,
        is_demo: record.is_demo,
      };
      const fullInsert = {
        ...baseInsert,
        business_context_json: normalizeBusinessContext(record.business_context_json),
        chat_persona_config_json: normalizeChatPersonaConfig(record.chat_persona_config_json),
      };

      let { data, error } = await supabase
        .from('workspaces')
        .insert(fullInsert)
        .select('*')
        .single();

      // Fallback kompatibel apabila migrasi v2 belum dijalankan pada Supabase lokal.
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const retry = await supabase
          .from('workspaces')
          .insert(baseInsert)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal membuat workspace baru.');
      }
      return data as WorkspaceRecord;
    },
    async findWorkspaceByUserId(userId) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('workspaces')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mencari workspace akun.');
      }
      return (data as WorkspaceRecord | null) ?? null;
    },
    async updateWorkspace(workspaceId, patch) {
      const supabase = requireSupabaseAdmin();
      const { data, error } = await supabase
        .from('workspaces')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', workspaceId)
        .select('*')
        .single();

      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          'Kolom v2.0 belum tersedia di Supabase. Jalankan skrip supabase/migration_v2.sql di SQL Editor.',
        );
      }

      if (error || !data) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memperbarui pengaturan workspace.');
      }
      return data as WorkspaceRecord;
    },
    seedWorkspace,
    async clearWorkspaceData(workspaceId) {
      const supabase = requireSupabaseAdmin();
      const optionalV2Tables = ['chat_messages', 'chat_persona_examples'] as const;
      for (const table of optionalV2Tables) {
        const { error } = await supabase.from(table).delete().eq('workspace_id', workspaceId);
        if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
          throw new AppError(500, 'INTERNAL_ERROR', `Gagal membersihkan tabel ${table}.`);
        }
      }

      const tables = [
        'outreach_queue',
        'proposals',
        'leads',
        'uploaded_documents',
        'agent_runs',
      ] as const;

      for (const table of tables) {
        const { error } = await supabase.from(table).delete().eq('workspace_id', workspaceId);
        if (error) {
          throw new AppError(500, 'INTERNAL_ERROR', `Gagal membersihkan tabel ${table}.`);
        }
      }
    },
    async getSummary(workspace) {
      const supabase = requireSupabaseAdmin();
      const [
        totalLeadsRes,
        qualifiedLeadsRes,
        shortlistedLeadsRes,
        contactedLeadsRes,
        readyProposalsRes,
        pendingApprovalsRes,
        recentRunsRes,
        dailyCostUsedIdr,
      ] = await Promise.all([
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id),
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id)
          .in('status', ['QUALIFIED', 'SHORTLISTED', 'DOC_READY', 'CONTACTED']),
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id)
          .eq('status', 'SHORTLISTED'),
        supabase
          .from('leads')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id)
          .eq('status', 'CONTACTED'),
        supabase
          .from('proposals')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id),
        supabase
          .from('outreach_queue')
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id', workspace.id)
          .eq('approval_status', 'PENDING_APPROVAL'),
        supabase
          .from('agent_runs')
          .select(
            'id, goal_prompt, doc_mode, model_source, model_used, data_source, estimated_cost_idr, duration_ms, status, created_at',
          )
          .eq('workspace_id', workspace.id)
          .order('created_at', { ascending: false })
          .limit(5),
        queryDailySystemCostIdr(),
      ]);

      return {
        counts: {
          totalLeads: totalLeadsRes.count ?? 0,
          qualifiedLeads: qualifiedLeadsRes.count ?? 0,
          shortlistedLeads: shortlistedLeadsRes.count ?? 0,
          readyProposals: readyProposalsRes.count ?? 0,
          pendingApprovals: pendingApprovalsRes.count ?? 0,
          contactedLeads: contactedLeadsRes.count ?? 0,
        },
        aiConfig: {
          modelSource: workspace.byok_enabled ? 'BYOK' : 'SYSTEM',
          byokEnabled: workspace.byok_enabled,
          dailyCostUsedIdr,
          dailyCostCapIdr: env.DAILY_COST_CAP_IDR,
        },
        recentRuns: (recentRunsRes.data ?? []).map((row) => ({
          ...(row as WorkspaceSummaryRun),
          estimated_cost_idr: Number(row.estimated_cost_idr ?? 0),
        })),
      };
    },
    async registerAuthUser({ email, password, businessName }) {
      const supabase = requireSupabaseAdmin();
      const created = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: businessName ? { business_name: businessName } : undefined,
      });

      if (created.error || !created.data.user) {
        const msg = created.error?.message.toLowerCase() ?? '';
        if (msg.includes('already') || msg.includes('registered')) {
          throw new AppError(409, 'ALREADY_PROCESSED', 'Email sudah terdaftar. Silakan masuk.');
        }
        throw new AppError(400, 'VALIDATION_ERROR', created.error?.message ?? 'Registrasi gagal.');
      }

      return { userId: created.data.user.id, email: created.data.user.email ?? email };
    },
    async loginAuthUser({ email, password }) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new AppError(500, 'INTERNAL_ERROR', 'Konfigurasi Supabase belum lengkap.');
      }

      const authClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const result = await authClient.auth.signInWithPassword({ email, password });

      if (result.error || !result.data.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi tidak valid.');
      }

      return { userId: result.data.user.id, email: result.data.user.email ?? email };
    },
    testLlm: (input) => testLlmConnection(input),
  };
}

export function createWorkspaceRouter(customDeps?: WorkspaceRouteDeps): Router {
  const deps = customDeps ?? createSupabaseWorkspaceDeps();
  const router = Router();
  const requireWs = createWorkspaceMiddleware({
    allowQueryParam: false,
    lookupWorkspace: deps.lookupWorkspace,
  });

  router.post('/judge-login', async (_req, res, next) => {
    try {
      const workspaceId = generateWorkspaceId('ws_demo');
      const created = await deps.createWorkspace({
        id: workspaceId,
        user_id: null,
        business_name: 'Apotek Sehat Lampung',
        business_type: 'Apotek & Kesehatan',
        owner_name: 'Budi Santoso',
        contact_info: '0812-3456-7890 | halo@apoteksehat.id',
        test_email: null,
        business_context_json: DEFAULT_DEMO_BUSINESS_CONTEXT,
        chat_persona_config_json: DEFAULT_DEMO_CHAT_PERSONA_CONFIG,
        byok_enabled: false,
        byok_provider: null,
        byok_api_key_encrypted: null,
        byok_reasoning_model: null,
        byok_fast_model: null,
        is_demo: true,
      });

      await deps.seedWorkspace(workspaceId);
      setWorkspaceCookie(res, workspaceId);

      res.status(200).json({
        workspaceId,
        workspace: toPublicWorkspace(created, deps.byokEncryptionKey),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/register', async (req, res, next) => {
    try {
      const payload = AuthRegisterRequestSchema.parse(req.body);
      const user = await deps.registerAuthUser({
        email: payload.email,
        password: payload.password,
        businessName: payload.business_name,
      });

      const workspaceId = generateWorkspaceId('ws_user');
      const created = await deps.createWorkspace({
        id: workspaceId,
        user_id: user.userId,
        business_name: payload.business_name ?? 'Bisnis Baru',
        business_type: 'Bisnis B2B',
        owner_name: user.email.split('@')[0] || 'Pemilik Usaha',
        contact_info: user.email,
        test_email: user.email,
        byok_enabled: false,
        byok_provider: null,
        byok_api_key_encrypted: null,
        byok_reasoning_model: null,
        byok_fast_model: null,
        is_demo: false,
      });

      setWorkspaceCookie(res, workspaceId);
      res.status(201).json({
        workspaceId,
        workspace: toPublicWorkspace(created, deps.byokEncryptionKey),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', async (req, res, next) => {
    try {
      const payload = AuthLoginRequestSchema.parse(req.body);
      const user = await deps.loginAuthUser({
        email: payload.email,
        password: payload.password,
      });

      let workspace = await deps.findWorkspaceByUserId(user.userId);
      if (!workspace) {
        const isDemoAccount = user.email.toLowerCase() === DEMO_ACCOUNT_EMAIL;
        const workspaceId = generateWorkspaceId('ws_user');
        workspace = await deps.createWorkspace({
          id: workspaceId,
          user_id: user.userId,
          business_name: isDemoAccount ? 'Apotek Sehat Lampung' : 'Bisnis B2B',
          business_type: isDemoAccount ? 'Apotek & Kesehatan' : 'Bisnis B2B',
          owner_name: isDemoAccount ? 'Budi Santoso' : user.email.split('@')[0] || 'Pemilik Usaha',
          contact_info: isDemoAccount ? '0812-3456-7890 | halo@apoteksehat.id' : user.email,
          test_email: isDemoAccount ? null : user.email,
          business_context_json: isDemoAccount ? DEFAULT_DEMO_BUSINESS_CONTEXT : undefined,
          chat_persona_config_json: isDemoAccount ? DEFAULT_DEMO_CHAT_PERSONA_CONFIG : undefined,
          byok_enabled: false,
          byok_provider: null,
          byok_api_key_encrypted: null,
          byok_reasoning_model: null,
          byok_fast_model: null,
          is_demo: isDemoAccount,
        });

        if (isDemoAccount) {
          await deps.seedWorkspace(workspace.id);
        }
      }

      setWorkspaceCookie(res, workspace.id);
      res.status(200).json({
        workspaceId: workspace.id,
        workspace: toPublicWorkspace(workspace, deps.byokEncryptionKey),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/summary', requireWs, async (req, res, next) => {
    try {
      const summary = await deps.getSummary(req.workspace!);
      res.status(200).json(summary);
    } catch (err) {
      next(err);
    }
  });

  router.get('/settings', requireWs, (req, res) => {
    res.status(200).json({
      workspace: toPublicWorkspace(req.workspace!, deps.byokEncryptionKey),
    });
  });

  router.patch('/settings', requireWs, async (req, res, next) => {
    try {
      const payload = UpdateWorkspaceSettingsRequestSchema.parse(req.body);
      const current = req.workspace!;
      const patch: Partial<WorkspaceRecord> = {};

      if (payload.business_name !== undefined) patch.business_name = payload.business_name;
      if (payload.business_type !== undefined) patch.business_type = payload.business_type;
      if (payload.owner_name !== undefined) patch.owner_name = payload.owner_name;
      if (payload.contact_info !== undefined) patch.contact_info = payload.contact_info;
      if (payload.test_email !== undefined) patch.test_email = payload.test_email;
      if (payload.business_context_json !== undefined) {
        patch.business_context_json = normalizeBusinessContext({
          ...normalizeBusinessContext(current.business_context_json),
          ...payload.business_context_json,
        });
      }
      if (payload.chat_persona_config_json !== undefined) {
        patch.chat_persona_config_json = normalizeChatPersonaConfig({
          ...normalizeChatPersonaConfig(current.chat_persona_config_json),
          ...payload.chat_persona_config_json,
        });
      }
      if (payload.byok_enabled !== undefined) patch.byok_enabled = payload.byok_enabled;
      if (payload.byok_provider !== undefined) patch.byok_provider = payload.byok_provider;
      if (payload.byok_reasoning_model !== undefined) {
        patch.byok_reasoning_model = payload.byok_reasoning_model;
      }
      if (payload.byok_fast_model !== undefined) {
        patch.byok_fast_model = payload.byok_fast_model;
      }

      if (payload.byok_api_key !== undefined) {
        patch.byok_api_key_encrypted = encryptApiKey(payload.byok_api_key, deps.byokEncryptionKey);
      }

      const nextByokEnabled = patch.byok_enabled ?? current.byok_enabled;
      const nextProvider =
        patch.byok_provider !== undefined ? patch.byok_provider : current.byok_provider;
      const nextEncryptedKey =
        patch.byok_api_key_encrypted !== undefined
          ? patch.byok_api_key_encrypted
          : current.byok_api_key_encrypted;

      if (nextByokEnabled && (!nextProvider || !nextEncryptedKey)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Untuk mengaktifkan BYOK, pilih provider dan masukkan API Key terlebih dahulu.',
        );
      }

      const updated = await deps.updateWorkspace(current.id, patch);
      res.status(200).json({
        workspace: toPublicWorkspace(updated, deps.byokEncryptionKey),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/test-llm', requireWs, async (req, res, next) => {
    try {
      const payload = TestLlmRequestSchema.parse(req.body);
      const result = await deps.testLlm(payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset', requireWs, async (req, res, next) => {
    try {
      const workspaceId = req.workspaceId!;
      await deps.clearWorkspaceData(workspaceId);
      const seeded = await deps.seedWorkspace(workspaceId);
      res.status(200).json({
        reset: true,
        seededLeads: seeded.seededLeads,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

