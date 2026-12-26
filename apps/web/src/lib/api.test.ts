import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BYOK_PROVIDERS,
  BYOK_PROVIDER_CATALOG,
  MAX_CANDIDATES_PER_RUN,
  UpdateWorkspaceSettingsRequestSchema,
  WORKSPACE_HEADER,
  WorkspaceSummaryResponseSchema,
} from '@temuinrekan/shared';
import {
  ApiClientError,
  apiFetch,
  buildWorkspaceUrl,
  isApiClientError,
  parseApiErrorResponse,
} from './api.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('shared constants lock 5 BYOK providers and MAX_CANDIDATES_PER_RUN = 5', () => {
  assert.equal(MAX_CANDIDATES_PER_RUN, 5);
  assert.deepEqual([...BYOK_PROVIDERS], ['deepseek', 'openai', 'gemini', 'anthropic', 'openrouter']);
  for (const provider of BYOK_PROVIDERS) {
    assert.equal(BYOK_PROVIDER_CATALOG[provider].id, provider);
    assert.ok(BYOK_PROVIDER_CATALOG[provider].defaultReasoningModel.length > 0);
    assert.ok(BYOK_PROVIDER_CATALOG[provider].defaultFastModel.length > 0);
  }
});

test('shared workspace schemas normalize blank test_email to null and parse summary', () => {
  const settings = UpdateWorkspaceSettingsRequestSchema.parse({
    business_name: 'Apotek Sehat Lampung',
    test_email: '',
  });
  assert.equal(settings.test_email, null);

  const summary = WorkspaceSummaryResponseSchema.parse({
    counts: {
      totalLeads: 12,
      qualifiedLeads: 8,
      readyProposals: 6,
      pendingApprovals: 4,
      contactedLeads: 2,
    },
    aiConfig: {
      modelSource: 'SYSTEM',
      byokEnabled: false,
      dailyCostUsedIdr: 430.5,
      dailyCostCapIdr: 20000,
    },
    recentRuns: [],
  });
  assert.equal(summary.counts.pendingApprovals, 4);
});

test('parseApiErrorResponse parses 401 UNAUTHORIZED, 401 BYOK_INVALID_KEY, and 429 RATE_LIMIT_EXCEEDED', () => {
  const unauth = parseApiErrorResponse(401, {
    error: {
      code: 'UNAUTHORIZED',
      message: 'Sesi workspace tidak valid.',
    },
  });
  assert.equal(unauth.status, 401);
  assert.equal(unauth.code, 'UNAUTHORIZED');
  assert.equal(unauth.isUnauthorized, true);
  assert.equal(unauth.isByokInvalidKey, false);

  const byokErr = parseApiErrorResponse(401, {
    error: {
      code: 'BYOK_INVALID_KEY',
      message: 'API key BYOK ditolak oleh OpenAI.',
      action: 'SWITCH_TO_SYSTEM_AI',
    },
  });
  assert.equal(byokErr.status, 401);
  assert.equal(byokErr.code, 'BYOK_INVALID_KEY');
  assert.equal(byokErr.action, 'SWITCH_TO_SYSTEM_AI');
  assert.equal(byokErr.isByokInvalidKey, true);
  assert.equal(byokErr.isUnauthorized, false);

  const rateErr = parseApiErrorResponse(429, {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Kuota harian System AI telah tercapai.',
      action: 'OPEN_REPLAY_OR_BYOK',
    },
  });
  assert.equal(rateErr.status, 429);
  assert.equal(rateErr.code, 'RATE_LIMIT_EXCEEDED');
  assert.equal(rateErr.action, 'OPEN_REPLAY_OR_BYOK');
  assert.equal(rateErr.isRateLimitExceeded, true);
});

test('parseApiErrorResponse falls back safely when response body is non-JSON', () => {
  const err = parseApiErrorResponse(502, 'Bad Gateway');
  assert.equal(err.status, 502);
  assert.equal(err.code, 'INTERNAL_ERROR');
  assert.equal(isApiClientError(err), true);
});

test('apiFetch attaches X-Workspace-Id header and parses standardized API errors', async () => {
  let capturedHeaders: Headers | undefined;
  let capturedUrl = '';

  const okData = await apiFetch<{ ok: boolean }>('/api/workspace/summary', {
    baseUrl: 'http://localhost:4000',
    workspaceId: 'ws_demo_1234',
    fetchImpl: async (input, init) => {
      capturedUrl = String(input);
      capturedHeaders = new Headers(init?.headers);
      return jsonResponse(200, { ok: true });
    },
  });

  assert.equal(okData.ok, true);
  assert.equal(capturedUrl, 'http://localhost:4000/api/workspace/summary');
  assert.equal(capturedHeaders?.get(WORKSPACE_HEADER), 'ws_demo_1234');

  await assert.rejects(
    () =>
      apiFetch('/api/agents/run', {
        method: 'POST',
        body: { goalPrompt: 'Cari pabrik obat Lampung' },
        baseUrl: 'http://localhost:4000',
        workspaceId: 'ws_demo_1234',
        fetchImpl: async () =>
          jsonResponse(429, {
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              message: 'Batas 10 run/jam tercapai.',
              action: 'OPEN_REPLAY_OR_BYOK',
            },
          }),
      }),
    (err: unknown) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 429);
      assert.equal(err.code, 'RATE_LIMIT_EXCEEDED');
      assert.equal(err.action, 'OPEN_REPLAY_OR_BYOK');
      return true;
    },
  );
});

test('apiFetch does not set JSON Content-Type for FormData uploads', async () => {
  let contentType: string | null = 'unset';
  const form = new FormData();
  form.append('file', new Blob(['pdf-bytes']), 'sample.pdf');

  await apiFetch('/api/documents/upload', {
    method: 'POST',
    body: form,
    baseUrl: 'http://localhost:4000',
    workspaceId: 'ws_demo_1234',
    fetchImpl: async (_input, init) => {
      contentType = new Headers(init?.headers).get('Content-Type');
      return jsonResponse(201, { uploadedDocId: 'doc_1' });
    },
  });

  assert.equal(contentType, null);
});

test('buildWorkspaceUrl appends workspaceId query parameter for SSE and file links', () => {
  assert.equal(
    buildWorkspaceUrl('/api/agents/runs/r1/stream', 'ws_demo_1', 'http://localhost:4000'),
    'http://localhost:4000/api/agents/runs/r1/stream?workspaceId=ws_demo_1',
  );
  assert.equal(
    buildWorkspaceUrl('/api/proposals/p1/file?download=1', 'ws_demo_1', 'http://localhost:4000'),
    'http://localhost:4000/api/proposals/p1/file?download=1&workspaceId=ws_demo_1',
  );
});
