import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { ApiErrorPayloadSchema } from '@temuinrekan/shared';
import { createApp } from '../app.js';
import { createAgentRateLimitMiddleware, getStartOfTodayWibIso } from './rateLimit.js';
import type { WorkspaceRecord } from './workspace.js';

function makeWorkspace(byokEnabled: boolean): WorkspaceRecord {
  return {
    id: byokEnabled ? 'ws_byok_1' : 'ws_sys_1',
    user_id: null,
    business_name: 'Apotek Sehat Lampung',
    business_type: 'Apotek & Kesehatan',
    owner_name: 'Budi Santoso',
    contact_info: '0812-3456-7890',
    test_email: null,
    byok_enabled: byokEnabled,
    byok_provider: byokEnabled ? 'openai' : null,
    byok_api_key_encrypted: null,
    byok_reasoning_model: null,
    byok_fast_model: null,
    is_demo: true,
  };
}

async function withRateLimitedServer(
  options: {
    byokEnabled: boolean;
    dailyCostIdr: number;
    dailyCostCapIdr?: number;
    maxRunsPerWindow?: number;
    now?: () => number;
  },
  run: (baseUrl: string) => Promise<void>,
) {
  let costChecks = 0;
  const limiter = createAgentRateLimitMiddleware({
    maxRunsPerWindow: options.maxRunsPerWindow ?? 10,
    windowMs: 60 * 60 * 1000,
    dailyCostCapIdr: options.dailyCostCapIdr ?? 20000,
    now: options.now,
    getDailySystemCostIdr: async () => {
      costChecks += 1;
      return options.dailyCostIdr;
    },
  });

  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    mountRoutes: (router) => {
      router.post(
        '/api/agents/run',
        (req, _res, next) => {
          req.workspace = makeWorkspace(options.byokEnabled);
          req.workspaceId = req.workspace.id;
          next();
        },
        limiter,
        (_req, res) => {
          res.status(202).json({ runId: 'run-ok', costChecks });
        },
      );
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

test('rateLimit allows 10 runs per hour per IP and rejects the 11th with 429 RATE_LIMIT_EXCEEDED', async () => {
  let currentTime = Date.parse('2026-12-20T10:00:00Z');

  await withRateLimitedServer(
    { byokEnabled: false, dailyCostIdr: 500, now: () => currentTime },
    async (baseUrl) => {
      for (let i = 1; i <= 10; i++) {
        const res = await fetch(`${baseUrl}/api/agents/run`, { method: 'POST' });
        assert.equal(res.status, 202, `request #${i} should be allowed`);
      }

      const eleventh = await fetch(`${baseUrl}/api/agents/run`, { method: 'POST' });
      assert.equal(eleventh.status, 429);
      assert.ok(Number(eleventh.headers.get('retry-after')) > 0);
      const body = ApiErrorPayloadSchema.parse(await eleventh.json());
      assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED');
      assert.equal(body.error.action, 'OPEN_REPLAY_OR_BYOK');

      // Advance clock past 1 hour: window resets.
      currentTime += 60 * 60 * 1000 + 1000;
      const afterReset = await fetch(`${baseUrl}/api/agents/run`, { method: 'POST' });
      assert.equal(afterReset.status, 202);
    },
  );
});

test('rateLimit rejects SYSTEM runs when daily cost cap is reached', async () => {
  await withRateLimitedServer(
    { byokEnabled: false, dailyCostIdr: 20000, dailyCostCapIdr: 20000 },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/agents/run`, { method: 'POST' });
      assert.equal(res.status, 429);
      const body = ApiErrorPayloadSchema.parse(await res.json());
      assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED');
      assert.equal(body.error.action, 'OPEN_REPLAY_OR_BYOK');
    },
  );
});

test('rateLimit bypasses IP limit and daily cost cap for BYOK sessions', async () => {
  await withRateLimitedServer(
    { byokEnabled: true, dailyCostIdr: 999999, dailyCostCapIdr: 20000, maxRunsPerWindow: 2 },
    async (baseUrl) => {
      for (let i = 1; i <= 4; i++) {
        const res = await fetch(`${baseUrl}/api/agents/run`, { method: 'POST' });
        assert.equal(res.status, 202);
        const body = (await res.json()) as { costChecks: number };
        assert.equal(body.costChecks, 0);
      }
    },
  );
});

test('createAgentRateLimitMiddleware rejects invalid non-positive limit configurations', () => {
  assert.throws(() => createAgentRateLimitMiddleware({ maxRunsPerWindow: 0 }));
  assert.throws(() => createAgentRateLimitMiddleware({ windowMs: 100 }));
  assert.throws(() => createAgentRateLimitMiddleware({ dailyCostCapIdr: -1 }));
});

test('getStartOfTodayWibIso computes midnight WIB (UTC+7) boundary accurately', () => {
  // 2026-12-20 18:00 UTC is 2026-12-21 01:00 WIB -> midnight WIB is 2026-12-20 17:00 UTC.
  assert.equal(
    getStartOfTodayWibIso(new Date('2026-12-20T18:00:00Z')),
    '2026-12-20T17:00:00.000Z',
  );
  // 2026-12-20 10:00 UTC is 2026-12-20 17:00 WIB -> midnight WIB is 2026-12-19 17:00 UTC.
  assert.equal(
    getStartOfTodayWibIso(new Date('2026-12-20T10:00:00Z')),
    '2026-12-19T17:00:00.000Z',
  );
});
