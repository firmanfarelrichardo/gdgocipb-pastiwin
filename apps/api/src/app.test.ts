import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { ApiErrorPayloadSchema, HealthResponseSchema } from '@temuinrekan/shared';
import { z } from 'zod';
import { createApp } from './app.js';
import { AppError } from './lib/errors.js';

async function withServer(
  setup: (app: ReturnType<typeof createApp>) => void,
  run: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({ allowedOrigins: ['http://localhost:5173'] });
  setup(app);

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

test('GET /health returns 200 OK matching API_CONTRACT and sets Helmet headers', async () => {
  await withServer(
    () => {},
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });

      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');

      const body = await res.json();
      const parsed = HealthResponseSchema.safeParse(body);
      assert.equal(parsed.success, true);
    },
  );
});

test('CORS blocks unlisted origins', async () => {
  await withServer(
    () => {},
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });

      assert.equal(res.headers.get('access-control-allow-origin'), null);
    },
  );
});

test('unknown routes return standardized 404 NOT_FOUND payload', async () => {
  await withServer(
    () => {},
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/non-existent-route`);
      assert.equal(res.status, 404);

      const body = await res.json();
      const parsed = ApiErrorPayloadSchema.safeParse(body);
      assert.equal(parsed.success, true);
      if (parsed.success) {
        assert.equal(parsed.data.error.code, 'NOT_FOUND');
      }
    },
  );
});

test('error handler serializes AppError with optional action', async () => {
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    mountRoutes: (router) => {
      router.get('/test/rate-limit', () => {
        throw new AppError(
          429,
          'RATE_LIMIT_EXCEEDED',
          'Kuota harian System AI telah tercapai.',
          'OPEN_REPLAY_OR_BYOK',
        );
      });
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/test/rate-limit`);
    assert.equal(res.status, 429);

    const body = await res.json();
    const parsed = ApiErrorPayloadSchema.parse(body);
    assert.equal(parsed.error.code, 'RATE_LIMIT_EXCEEDED');
    assert.equal(parsed.error.action, 'OPEN_REPLAY_OR_BYOK');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

test('error handler maps ZodError to 400 VALIDATION_ERROR and unexpected errors to 500 INTERNAL_ERROR', async () => {
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    mountRoutes: (router) => {
      router.get('/test/zod', () => {
        z.object({ goalPrompt: z.string().min(5) }).parse({ goalPrompt: 'a' });
      });
      router.get('/test/crash', () => {
        throw new Error('sensitive db password details');
      });
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address() as AddressInfo;

  try {
    const zodRes = await fetch(`http://127.0.0.1:${port}/test/zod`);
    assert.equal(zodRes.status, 400);
    const zodBody = ApiErrorPayloadSchema.parse(await zodRes.json());
    assert.equal(zodBody.error.code, 'VALIDATION_ERROR');

    const crashRes = await fetch(`http://127.0.0.1:${port}/test/crash`);
    assert.equal(crashRes.status, 500);
    const rawCrashText = await crashRes.text();
    assert.equal(rawCrashText.includes('sensitive db password details'), false);
    const crashBody = ApiErrorPayloadSchema.parse(JSON.parse(rawCrashText));
    assert.equal(crashBody.error.code, 'INTERNAL_ERROR');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

