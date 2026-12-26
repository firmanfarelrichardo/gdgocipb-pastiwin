import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { SseAgentEventSchema, type SseAgentEvent } from '@temuinrekan/shared';
import express from 'express';
import { SseBroker } from './sseBroker.js';

function makeEvent(
  type: SseAgentEvent['type'],
  payload: Record<string, unknown> = {},
): SseAgentEvent {
  return SseAgentEventSchema.parse({
    type,
    timestamp: new Date().toISOString(),
    agent: 'Mini CEO Orchestrator',
    tool: 'plan_subtasks',
    status: 'done',
    payload,
  });
}

test('SseBroker buffers events, sets anti-buffering headers, and streams until COMPLETE', async () => {
  const broker = new SseBroker({ retentionMs: 5000 });
  const app = express();
  app.get('/stream/:id', (req, res) => {
    broker.attachSseStream(req, res, String(req.params.id), { heartbeatMs: 100 });
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const runId = 'run-sse-test-1';

    broker.publish(runId, makeEvent('RUBRIC_CREATED', { totalWeight: 100 }));

    const responsePromise = fetch(`http://127.0.0.1:${port}/stream/${runId}`);
    setTimeout(() => {
      broker.publish(runId, makeEvent('TOOL_CALL', { found: 5 }));
      broker.publish(runId, makeEvent('COMPLETE', { status: 'COMPLETED' }));
    }, 30);

    const res = await responsePromise;
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type')?.includes('text/event-stream'), true);
    assert.equal(res.headers.get('x-accel-buffering'), 'no');
    assert.equal(res.headers.get('cache-control'), 'no-cache, no-transform');

    const rawText = await res.text();
    const dataEvents = rawText
      .split('\n\n')
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => JSON.parse(chunk.slice(6)) as SseAgentEvent);

    assert.equal(dataEvents.length, 3);
    assert.equal(dataEvents[0]?.type, 'RUBRIC_CREATED');
    assert.equal(dataEvents[1]?.type, 'TOOL_CALL');
    assert.equal(dataEvents[2]?.type, 'COMPLETE');
    assert.equal(broker.isFinished(runId), true);
  } finally {
    broker.clear('run-sse-test-1');
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

test('SseBroker writeStaticTraceAndEnd emits buffered trace and ends stream immediately', async () => {
  const broker = new SseBroker();
  const app = express();
  app.get('/static', (_req, res) => {
    broker.writeStaticTraceAndEnd(res, [
      makeEvent('RUBRIC_CREATED', { step: 1 }),
      makeEvent('COMPLETE', { status: 'COMPLETED' }),
    ]);
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/static`);
    assert.equal(res.status, 200);
    const body = await res.text();
    const lines = body
      .split('\n\n')
      .filter((chunk) => chunk.startsWith('data: '))
      .map((chunk) => JSON.parse(chunk.slice(6)) as SseAgentEvent);
    assert.equal(lines.length, 2);
    assert.equal(lines[1]?.type, 'COMPLETE');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});
