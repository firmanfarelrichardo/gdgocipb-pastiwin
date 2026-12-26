import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { requireSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../lib/errors.js';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DEFAULT_MAX_RUNS_PER_HOUR = 10;
const DEFAULT_WINDOW_MS = 60 * 60 * 1000;

export function getStartOfTodayWibIso(now: Date = new Date()): string {
  const wibTime = new Date(now.getTime() + WIB_OFFSET_MS);
  const startOfWibDayUtcMs =
    Date.UTC(wibTime.getUTCFullYear(), wibTime.getUTCMonth(), wibTime.getUTCDate()) -
    WIB_OFFSET_MS;
  return new Date(startOfWibDayUtcMs).toISOString();
}

export async function queryDailySystemCostIdr(now: Date = new Date()): Promise<number> {
  const supabase = requireSupabaseAdmin();
  const startOfDayIso = getStartOfTodayWibIso(now);

  const { data, error } = await supabase
    .from('agent_runs')
    .select('estimated_cost_idr')
    .eq('model_source', 'SYSTEM')
    .gte('created_at', startOfDayIso);

  if (error) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal memeriksa kuota harian System AI.');
  }

  return (data ?? []).reduce((sum, row) => {
    const cost = Number((row as { estimated_cost_idr?: number | string | null }).estimated_cost_idr ?? 0);
    return sum + (Number.isFinite(cost) ? cost : 0);
  }, 0);
}

export interface CreateAgentRateLimitOptions {
  maxRunsPerWindow?: number;
  windowMs?: number;
  dailyCostCapIdr?: number;
  getDailySystemCostIdr?: (now: Date) => Promise<number>;
  now?: () => number;
}

function resolveClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function createAgentRateLimitMiddleware(
  options: CreateAgentRateLimitOptions = {},
): RequestHandler {
  const maxRunsPerWindow = options.maxRunsPerWindow ?? DEFAULT_MAX_RUNS_PER_HOUR;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const dailyCostCapIdr = options.dailyCostCapIdr ?? env.DAILY_COST_CAP_IDR;
  const getDailySystemCostIdr = options.getDailySystemCostIdr ?? queryDailySystemCostIdr;
  const now = options.now ?? (() => Date.now());

  if (!Number.isInteger(maxRunsPerWindow) || maxRunsPerWindow < 1) {
    throw new Error('maxRunsPerWindow harus berupa bilangan bulat >= 1.');
  }
  if (!Number.isFinite(windowMs) || windowMs < 1000) {
    throw new Error('windowMs harus >= 1000 ms.');
  }
  if (!Number.isFinite(dailyCostCapIdr) || dailyCostCapIdr < 0) {
    throw new Error('dailyCostCapIdr harus >= 0.');
  }

  const hitsByIp = new Map<string, number[]>();

  function pruneExpiredBuckets(cutoffMs: number) {
    for (const [ip, timestamps] of hitsByIp.entries()) {
      const active = timestamps.filter((ts) => ts > cutoffMs);
      if (active.length === 0) {
        hitsByIp.delete(ip);
      } else if (active.length !== timestamps.length) {
        hitsByIp.set(ip, active);
      }
    }
  }

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.workspace?.byok_enabled) {
        next();
        return;
      }

      const currentMs = now();
      const cutoffMs = currentMs - windowMs;
      if (hitsByIp.size > 200) {
        pruneExpiredBuckets(cutoffMs);
      }

      const ip = resolveClientIp(req);
      const recentHits = (hitsByIp.get(ip) ?? []).filter((ts) => ts > cutoffMs);

      if (recentHits.length >= maxRunsPerWindow) {
        const oldestHit = recentHits[0] ?? currentMs;
        const retryAfterSec = Math.max(1, Math.ceil((oldestHit + windowMs - currentMs) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        next(
          new AppError(
            429,
            'RATE_LIMIT_EXCEEDED',
            'Batas 10 eksekusi agen per jam per IP telah tercapai. Gunakan Replay Trace atau aktifkan BYOK.',
            'OPEN_REPLAY_OR_BYOK',
          ),
        );
        return;
      }

      const dailyCostUsed = await getDailySystemCostIdr(new Date(currentMs));
      if (dailyCostUsed >= dailyCostCapIdr) {
        next(
          new AppError(
            429,
            'RATE_LIMIT_EXCEEDED',
            'Kuota harian System AI telah tercapai. Gunakan Replay Trace atau aktifkan BYOK.',
            'OPEN_REPLAY_OR_BYOK',
          ),
        );
        return;
      }

      recentHits.push(currentMs);
      hitsByIp.set(ip, recentHits);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const agentRateLimit = createAgentRateLimitMiddleware();
