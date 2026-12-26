import { EventEmitter } from 'node:events';
import { SseAgentEventSchema, type SseAgentEvent } from '@temuinrekan/shared';
import type { Request, Response } from 'express';

export const DEFAULT_SSE_HEARTBEAT_MS = 15_000;
export const DEFAULT_SSE_RETENTION_MS = 10 * 60 * 1000;

interface RunChannelState {
  emitter: EventEmitter;
  events: SseAgentEvent[];
  finished: boolean;
  cleanupTimer?: NodeJS.Timeout;
}

export interface AttachSseStreamOptions {
  heartbeatMs?: number;
}

export interface SseBrokerOptions {
  retentionMs?: number;
}

function isTerminalEvent(event: SseAgentEvent): boolean {
  return event.type === 'COMPLETE' || event.type === 'ERROR';
}

export class SseBroker {
  private readonly channels = new Map<string, RunChannelState>();
  private readonly retentionMs: number;

  constructor(options: SseBrokerOptions = {}) {
    this.retentionMs = options.retentionMs ?? DEFAULT_SSE_RETENTION_MS;
  }

  private getOrCreateChannel(runId: string): RunChannelState {
    let channel = this.channels.get(runId);
    if (!channel) {
      const emitter = new EventEmitter();
      emitter.setMaxListeners(50);
      channel = {
        emitter,
        events: [],
        finished: false,
      };
      this.channels.set(runId, channel);
    }
    return channel;
  }

  private scheduleCleanup(runId: string, channel: RunChannelState): void {
    if (channel.cleanupTimer) {
      clearTimeout(channel.cleanupTimer);
    }
    const timer = setTimeout(() => {
      channel.emitter.removeAllListeners();
      this.channels.delete(runId);
    }, this.retentionMs);
    timer.unref();
    channel.cleanupTimer = timer;
  }

  publish(runId: string, event: SseAgentEvent): void {
    const parsed = SseAgentEventSchema.parse(event);
    const channel = this.getOrCreateChannel(runId);
    channel.events.push(parsed);
    channel.emitter.emit('event', parsed);

    if (isTerminalEvent(parsed)) {
      this.markFinished(runId);
    }
  }

  markFinished(runId: string): void {
    const channel = this.getOrCreateChannel(runId);
    channel.finished = true;
    this.scheduleCleanup(runId, channel);
  }

  hasChannel(runId: string): boolean {
    return this.channels.has(runId);
  }

  isFinished(runId: string): boolean {
    return this.channels.get(runId)?.finished ?? false;
  }

  getBufferedEvents(runId: string): SseAgentEvent[] {
    return [...(this.channels.get(runId)?.events ?? [])];
  }

  subscribe(runId: string, listener: (event: SseAgentEvent) => void): () => void {
    const channel = this.getOrCreateChannel(runId);
    channel.emitter.on('event', listener);
    return () => {
      channel.emitter.off('event', listener);
    };
  }

  clear(runId: string): void {
    const channel = this.channels.get(runId);
    if (!channel) return;
    if (channel.cleanupTimer) {
      clearTimeout(channel.cleanupTimer);
    }
    channel.emitter.removeAllListeners();
    this.channels.delete(runId);
  }

  attachSseStream(
    req: Request,
    res: Response,
    runId: string,
    options: AttachSseStreamOptions = {},
  ): void {
    const heartbeatMs = options.heartbeatMs ?? DEFAULT_SSE_HEARTBEAT_MS;

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    const buffered = this.getBufferedEvents(runId);
    let sentCount = 0;
    let closed = false;

    const cleanup = (unsubscribe: () => void, heartbeatTimer?: NodeJS.Timeout) => {
      if (closed) return;
      closed = true;
      unsubscribe();
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
      }
      if (!res.writableEnded) {
        res.end();
      }
    };

    const writeEvent = (event: SseAgentEvent) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    for (const event of buffered) {
      writeEvent(event);
      sentCount += 1;
      if (isTerminalEvent(event)) {
        res.end();
        return;
      }
    }

    if (this.isFinished(runId)) {
      res.end();
      return;
    }

    let unsubscribe = () => {};
    const heartbeatTimer = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, heartbeatMs);
    heartbeatTimer.unref();

    unsubscribe = this.subscribe(runId, (event) => {
      // Skip duplicates if an event arrived while flushing buffer.
      const currentBuffer = this.getBufferedEvents(runId);
      if (sentCount < currentBuffer.length) {
        while (sentCount < currentBuffer.length) {
          const nextEvent = currentBuffer[sentCount];
          sentCount += 1;
          if (nextEvent) {
            writeEvent(nextEvent);
            if (isTerminalEvent(nextEvent)) {
              cleanup(unsubscribe, heartbeatTimer);
              return;
            }
          }
        }
        return;
      }

      writeEvent(event);
      if (isTerminalEvent(event)) {
        cleanup(unsubscribe, heartbeatTimer);
      }
    });

    req.on('close', () => cleanup(unsubscribe, heartbeatTimer));
    res.on('close', () => cleanup(unsubscribe, heartbeatTimer));
  }

  writeStaticTraceAndEnd(res: Response, events: SseAgentEvent[]): void {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    for (const event of events) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    res.end();
  }
}

export const sseBroker = new SseBroker();
