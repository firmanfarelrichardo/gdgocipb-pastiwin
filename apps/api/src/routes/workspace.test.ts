import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  ApiErrorPayloadSchema,
  TestLlmResponseSchema,
  WORKSPACE_HEADER,
  WorkspaceAuthSessionResponseSchema,
  WorkspaceResetResponseSchema,
  WorkspaceSettingsResponseSchema,
  WorkspaceSummaryResponseSchema,
} from '@temuinrekan/shared';
import { createApp } from '../app.js';
import { AppError } from '../lib/errors.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { createWorkspaceRouter, type WorkspaceRouteDeps } from './workspace.js';

const TEST_HEX_KEY = '0123456789abcdef'.repeat(4);

function createMockWorkspaceDeps() {
  const workspaces = new Map<string, WorkspaceRecord>();
  const seededCounts = new Map<string, number>();
  const users = new Map<string, { id: string; email: string; password: string }>();
  let resetCalls = 0;

  const deps: WorkspaceRouteDeps = {
    byokEncryptionKey: TEST_HEX_KEY,
    dailyCostCapIdr: 20000,
    lookupWorkspace: async (id) => workspaces.get(id) ?? null,
    createWorkspace: async (record) => {
      workspaces.set(record.id, { ...record });
      return { ...record };
    },
    findWorkspaceByUserId: async (userId) => {
      for (const ws of workspaces.values()) {
        if (ws.user_id === userId) return { ...ws };
      }
      return null;
    },
    updateWorkspace: async (id, patch) => {
      const current = workspaces.get(id);
      if (!current) throw new AppError(404, 'NOT_FOUND', 'Workspace tidak ditemukan.');
      const next: WorkspaceRecord = {
        ...current,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      workspaces.set(id, next);
      return { ...next };
    },
    seedWorkspace: async (workspaceId) => {
      seededCounts.set(workspaceId, 3);
      return { seededLeads: 3, sampleRunId: `run_${workspaceId}` };
    },
    clearWorkspaceData: async (workspaceId) => {
      resetCalls += 1;
      seededCounts.set(workspaceId, 0);
    },
    getSummary: async (workspace) => {
      const leadsCount = seededCounts.get(workspace.id) ?? 0;
      return {
        counts: {
          totalLeads: leadsCount,
          qualifiedLeads: leadsCount > 0 ? 2 : 0,
          readyProposals: leadsCount > 0 ? 2 : 0,
          pendingApprovals: leadsCount > 0 ? 1 : 0,
          contactedLeads: leadsCount > 0 ? 1 : 0,
        },
        aiConfig: {
          modelSource: workspace.byok_enabled ? 'BYOK' : 'SYSTEM',
          byokEnabled: workspace.byok_enabled,
          dailyCostUsedIdr: 185.5,
          dailyCostCapIdr: 20000,
        },
        recentRuns: [],
      };
    },
    registerAuthUser: async ({ email, password }) => {
      for (const existing of users.values()) {
        if (existing.email === email) {
          throw new AppError(409, 'ALREADY_PROCESSED', 'Email sudah terdaftar.');
        }
      }
      const id = `00000000-0000-4000-8000-${String(users.size + 1).padStart(12, '0')}`;
      users.set(id, { id, email, password });
      return { userId: id, email };
    },
    loginAuthUser: async ({ email, password }) => {
      for (const existing of users.values()) {
        if (existing.email === email && existing.password === password) {
          return { userId: existing.id, email: existing.email };
        }
      }
      throw new AppError(401, 'UNAUTHORIZED', 'Email atau kata sandi salah.');
    },
    testLlm: async ({ apiKey }) => {
      if (apiKey === 'sk-bad-key-1234') {
        throw new AppError(401, 'BYOK_INVALID_KEY', 'API Key ditolak.', 'SWITCH_TO_SYSTEM_AI');
      }
      return { valid: true, latencyMs: 120, supportsJson: true };
    },
  };

  return { deps, workspaces, getResetCalls: () => resetCalls };
}

async function withWorkspaceApi(run: (baseUrl: string, state: ReturnType<typeof createMockWorkspaceDeps>) => Promise<void>) {
  const state = createMockWorkspaceDeps();
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    disableDefaultRoutes: true,
    mountRoutes: (router) => {
      router.use('/api/workspace', createWorkspaceRouter(state.deps));
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}`, state);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('two judge-login sessions create isolated workspaces that cannot read or mutate each other (FR-05)', async () => {
  await withWorkspaceApi(async (baseUrl) => {
    const loginA = await fetch(`${baseUrl}/api/workspace/judge-login`, { method: 'POST' });
    const loginB = await fetch(`${baseUrl}/api/workspace/judge-login`, { method: 'POST' });

    assert.equal(loginA.status, 200);
    assert.equal(loginB.status, 200);

    const sessionA = WorkspaceAuthSessionResponseSchema.parse(await loginA.json());
    const sessionB = WorkspaceAuthSessionResponseSchema.parse(await loginB.json());
    assert.notEqual(sessionA.workspaceId, sessionB.workspaceId);

    // Mutate workspace A business_name; workspace B must remain untouched.
    const patchA = await fetch(`${baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: sessionA.workspaceId,
      },
      body: JSON.stringify({ business_name: 'Apotek Khusus Juri A' }),
    });
    assert.equal(patchA.status, 200);

    const getB = await fetch(`${baseUrl}/api/workspace/settings`, {
      headers: { [WORKSPACE_HEADER]: sessionB.workspaceId },
    });
    assert.equal(getB.status, 200);
    const settingsB = WorkspaceSettingsResponseSchema.parse(await getB.json());
    assert.equal(settingsB.workspace.business_name, 'Apotek Sehat Lampung');
    assert.notEqual(settingsB.workspace.business_name, 'Apotek Khusus Juri A');
  });
});

test('PATCH /settings encrypts BYOK key and returns only byok_api_key_masked', async () => {
  await withWorkspaceApi(async (baseUrl, state) => {
    const login = await fetch(`${baseUrl}/api/workspace/judge-login`, { method: 'POST' });
    const { workspaceId } = WorkspaceAuthSessionResponseSchema.parse(await login.json());

    const rawSecret = 'sk-proj-supersecretkey8a2f';
    const patchRes = await fetch(`${baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: workspaceId,
      },
      body: JSON.stringify({
        test_email: 'juri@temuinrekan.id',
        byok_enabled: true,
        byok_provider: 'openai',
        byok_api_key: rawSecret,
        byok_reasoning_model: 'gpt-4o',
        byok_fast_model: 'gpt-4o-mini',
      }),
    });

    assert.equal(patchRes.status, 200);
    const rawText = await patchRes.text();
    assert.equal(rawText.includes(rawSecret), false);
    assert.equal(rawText.includes('byok_api_key_encrypted'), false);

    const parsed = WorkspaceSettingsResponseSchema.parse(JSON.parse(rawText));
    assert.equal(parsed.workspace.byok_enabled, true);
    assert.equal(parsed.workspace.byok_provider, 'openai');
    assert.equal(parsed.workspace.byok_api_key_masked, 'sk-•••••8a2f');

    const stored = state.workspaces.get(workspaceId);
    assert.ok(stored?.byok_api_key_encrypted);
    assert.notEqual(stored.byok_api_key_encrypted, rawSecret);
  });
});

test('auth register, auth login, test-llm, summary, and reset endpoints match API_CONTRACT', async () => {
  await withWorkspaceApi(async (baseUrl, state) => {
    const regRes = await fetch(`${baseUrl}/api/workspace/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@klinik.id',
        password: 'StrongPassword123!',
        business_name: 'Klinik Nusantara',
      }),
    });
    assert.equal(regRes.status, 201);
    const regSession = WorkspaceAuthSessionResponseSchema.parse(await regRes.json());
    assert.equal(regSession.workspace.business_name, 'Klinik Nusantara');

    const loginRes = await fetch(`${baseUrl}/api/workspace/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@klinik.id', password: 'StrongPassword123!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginSession = WorkspaceAuthSessionResponseSchema.parse(await loginRes.json());
    assert.equal(loginSession.workspaceId, regSession.workspaceId);

    const badLogin = await fetch(`${baseUrl}/api/workspace/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@klinik.id', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);
    assert.equal(ApiErrorPayloadSchema.parse(await badLogin.json()).error.code, 'UNAUTHORIZED');

    const testOk = await fetch(`${baseUrl}/api/workspace/settings/test-llm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: loginSession.workspaceId,
      },
      body: JSON.stringify({ provider: 'openai', apiKey: 'sk-good-key-1234', model: 'gpt-4o-mini' }),
    });
    assert.equal(testOk.status, 200);
    assert.equal(TestLlmResponseSchema.parse(await testOk.json()).valid, true);

    const testBad = await fetch(`${baseUrl}/api/workspace/settings/test-llm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: loginSession.workspaceId,
      },
      body: JSON.stringify({ provider: 'openai', apiKey: 'sk-bad-key-1234', model: 'gpt-4o-mini' }),
    });
    assert.equal(testBad.status, 401);
    assert.equal(ApiErrorPayloadSchema.parse(await testBad.json()).error.code, 'BYOK_INVALID_KEY');

    const resetRes = await fetch(`${baseUrl}/api/workspace/reset`, {
      method: 'POST',
      headers: { [WORKSPACE_HEADER]: loginSession.workspaceId },
    });
    assert.equal(resetRes.status, 200);
    const resetBody = WorkspaceResetResponseSchema.parse(await resetRes.json());
    assert.equal(resetBody.reset, true);
    assert.equal(resetBody.seededLeads, 3);
    assert.equal(state.getResetCalls(), 1);

    const summaryRes = await fetch(`${baseUrl}/api/workspace/summary`, {
      headers: { [WORKSPACE_HEADER]: loginSession.workspaceId },
    });
    assert.equal(summaryRes.status, 200);
    const summary = WorkspaceSummaryResponseSchema.parse(await summaryRes.json());
    assert.equal(summary.counts.totalLeads, 3);
    assert.equal(summary.counts.pendingApprovals, 1);
  });
});

test('v2 business_context_json and chat_persona_config_json seed and partial merge cleanly via PATCH /settings', async () => {
  await withWorkspaceApi(async (baseUrl) => {
    const loginRes = await fetch(`${baseUrl}/api/workspace/judge-login`, { method: 'POST' });
    assert.equal(loginRes.status, 200);
    const session = WorkspaceAuthSessionResponseSchema.parse(await loginRes.json());
    assert.equal(session.workspace.business_context_json?.business_role, 'BUYER');
    assert.ok((session.workspace.business_context_json?.knowledge_facts.length ?? 0) >= 3);
    assert.equal(session.workspace.chat_persona_config_json?.tone, 'RAMAH_PROFESIONAL');

    // Partial update of business_context_json & chat_persona_config_json should preserve untouched fields
    const patchRes = await fetch(`${baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [WORKSPACE_HEADER]: session.workspaceId,
      },
      body: JSON.stringify({
        business_context_json: {
          operating_region: 'Bandar Lampung, Metro, dan Palembang',
        },
        chat_persona_config_json: {
          response_length: 'SINGKAT',
          custom_instructions: 'Sapa dengan Bapak/Ibu dan selalu tawarkan katalog.',
        },
      }),
    });

    assert.equal(patchRes.status, 200);
    const updated = WorkspaceSettingsResponseSchema.parse(await patchRes.json());
    assert.equal(
      updated.workspace.business_context_json?.operating_region,
      'Bandar Lampung, Metro, dan Palembang',
    );
    assert.equal(updated.workspace.business_context_json?.business_role, 'BUYER');
    assert.ok((updated.workspace.business_context_json?.knowledge_facts.length ?? 0) >= 3);
    assert.equal(updated.workspace.chat_persona_config_json?.response_length, 'SINGKAT');
    assert.equal(updated.workspace.chat_persona_config_json?.tone, 'RAMAH_PROFESIONAL');
    assert.match(
      updated.workspace.chat_persona_config_json?.custom_instructions ?? '',
      /katalog/i,
    );
  });
});
