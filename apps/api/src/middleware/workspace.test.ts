import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  ApiErrorPayloadSchema,
  WORKSPACE_HEADER,
  WORKSPACE_STORAGE_KEY,
  WorkspacePublicSchema,
} from '@temuinrekan/shared';
import { createApp } from '../app.js';
import { encryptApiKey } from '../lib/crypto.js';
import {
  createWorkspaceMiddleware,
  toPublicWorkspace,
  type WorkspaceRecord,
} from './workspace.js';

const TEST_HEX_KEY = '0123456789abcdef'.repeat(4);

const SAMPLE_WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_9f8a7b6c',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890 | halo@apoteksehat.id',
  test_email: 'juri@example.com',
  byok_enabled: true,
  byok_provider: 'openai',
  byok_api_key_encrypted: encryptApiKey('sk-proj-secret1234568a2f', TEST_HEX_KEY),
  byok_reasoning_model: 'gpt-4o',
  byok_fast_model: 'gpt-4o-mini',
  is_demo: true,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
};

async function withWorkspaceServer(
  allowQueryParam: boolean,
  run: (baseUrl: string) => Promise<void>,
) {
  const middleware = createWorkspaceMiddleware({
    allowQueryParam,
    lookupWorkspace: async (id) => (id === SAMPLE_WORKSPACE.id ? SAMPLE_WORKSPACE : null),
  });

  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    mountRoutes: (router) => {
      router.get('/api/protected', middleware, (req, res) => {
        res.status(200).json({
          workspaceId: req.workspaceId,
          workspace: toPublicWorkspace(req.workspace!, TEST_HEX_KEY),
        });
      });
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('workspace middleware accepts valid X-Workspace-Id header and masks BYOK key in public view', async () => {
  await withWorkspaceServer(false, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/protected`, {
      headers: { [WORKSPACE_HEADER]: SAMPLE_WORKSPACE.id },
    });

    assert.equal(res.status, 200);
    const raw = await res.text();
    assert.equal(raw.includes('sk-proj-secret1234568a2f'), false);
    assert.equal(raw.includes('byok_api_key_encrypted'), false);

    const body = JSON.parse(raw) as { workspaceId: string; workspace: unknown };
    assert.equal(body.workspaceId, SAMPLE_WORKSPACE.id);
    const parsed = WorkspacePublicSchema.parse(body.workspace);
    assert.equal(parsed.byok_api_key_masked, 'sk-•••••8a2f');
  });
});

test('workspace middleware accepts cookie when header is absent', async () => {
  await withWorkspaceServer(false, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/protected`, {
      headers: { Cookie: `foo=bar; ${WORKSPACE_STORAGE_KEY}=${SAMPLE_WORKSPACE.id}` },
    });

    assert.equal(res.status, 200);
    const body = (await res.json()) as { workspaceId: string };
    assert.equal(body.workspaceId, SAMPLE_WORKSPACE.id);
  });
});

test('workspace middleware rejects query param by default and allows it only when allowQueryParam is true', async () => {
  await withWorkspaceServer(false, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/protected?workspaceId=${SAMPLE_WORKSPACE.id}`);
    assert.equal(res.status, 401);
    const body = ApiErrorPayloadSchema.parse(await res.json());
    assert.equal(body.error.code, 'UNAUTHORIZED');
  });

  await withWorkspaceServer(true, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/protected?workspaceId=${SAMPLE_WORKSPACE.id}`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { workspaceId: string };
    assert.equal(body.workspaceId, SAMPLE_WORKSPACE.id);
  });
});

test('workspace middleware returns 401 UNAUTHORIZED when workspaceId is missing or unknown', async () => {
  await withWorkspaceServer(true, async (baseUrl) => {
    const missingRes = await fetch(`${baseUrl}/api/protected`);
    assert.equal(missingRes.status, 401);
    assert.equal(ApiErrorPayloadSchema.parse(await missingRes.json()).error.code, 'UNAUTHORIZED');

    const unknownRes = await fetch(`${baseUrl}/api/protected`, {
      headers: { [WORKSPACE_HEADER]: 'ws_unknown_9999' },
    });
    assert.equal(unknownRes.status, 401);
    assert.equal(ApiErrorPayloadSchema.parse(await unknownRes.json()).error.code, 'UNAUTHORIZED');
  });
});
