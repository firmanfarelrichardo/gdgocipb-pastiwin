import {
  DynamicRubricSchema,
  SseAgentEventSchema,
  type DataSource,
  type RunStatus,
  type SseAgentEvent,
  type ValidDynamicRubric,
} from '@temuinrekan/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TraceStepItem } from '@/components/domain/TracePanel';
import { buildWorkspaceUrl } from '@/lib/api';

export interface StreamTerminalSummary {
  status: RunStatus;
  qualifiedCount: number;
  disqualifiedCount: number;
  failedCount: number;
  dataSource?: DataSource;
  emptyReason?: 'ZERO_RESULTS' | 'ALL_DISQUALIFIED';
  message?: string;
  estimatedCostIdr?: number;
  durationMs?: number;
}

export interface StreamErrorInfo {
  code: string;
  message: string;
  action?: string;
}

function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 8) || '--:--:--';
  }
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ':');
}

function formatAgentLabel(agent?: string): string {
  if (!agent) return 'Pipeline';
  if (/orchestrator/i.test(agent)) return 'Orchestrator';
  if (/auditor/i.test(agent)) return 'Auditor';
  if (/document/i.test(agent)) return 'Document';
  if (/outreach/i.test(agent)) return 'Outreach';
  return agent;
}

export function extractRubricFromSseEvent(event: SseAgentEvent): ValidDynamicRubric | null {
  if (event.type !== 'RUBRIC_CREATED') return null;

  const candidate = event.payload.rubric ?? {
    is_valid_b2b_request: true,
    rejection_reason: null,
    search_query: String(event.payload.search_query ?? 'mitra bisnis'),
    target_city: String(event.payload.target_city ?? 'Indonesia'),
    hard_filters: event.payload.hard_filters ?? [],
    weighted_criteria: event.payload.weighted_criteria ?? [],
    subtasks: event.payload.subtasks ?? ['Susun rubrik', 'Cari mitra', 'Audit kandidat'],
  };

  const parsed = DynamicRubricSchema.safeParse(candidate);
  if (parsed.success && parsed.data.is_valid_b2b_request) {
    return parsed.data;
  }
  return null;
}

export function sseEventToTraceStep(event: SseAgentEvent, index: number): TraceStepItem {
  const payload = event.payload ?? {};
  const timestamp = formatTimeShort(event.timestamp);
  const agent = formatAgentLabel(event.agent);

  if (event.type === 'RUBRIC_CREATED') {
    const criteriaCount = Array.isArray(payload.weighted_criteria)
      ? payload.weighted_criteria.length
      : typeof payload.criteriaCount === 'number'
        ? payload.criteriaCount
        : 4;
    return {
      id: `sse-${index}-rubric`,
      timestamp,
      agent,
      tool: event.tool ?? 'plan_subtasks',
      status: 'done',
      summary: `Rubrik Dinamis (${criteriaCount} kriteria, total 100 poin) selesai disusun.`,
      payload,
    };
  }

  if (event.type === 'TOOL_CALL') {
    if (payload.failed) {
      return {
        id: `sse-${index}-tool-fail`,
        timestamp,
        agent,
        tool: event.tool ?? 'evaluate_partner_rubric',
        status: 'warning',
        summary: `Sebagian mitra gagal diproses (${String(payload.companyName ?? '-')}).`,
        payload,
      };
    }

    const found = typeof payload.found === 'number' ? payload.found : 0;
    const sourceLabel =
      payload.dataSource === 'GOOGLE_PLACES'
        ? 'Google Places API (New)'
        : 'Simulated Business Directory';
    return {
      id: `sse-${index}-tool`,
      timestamp,
      agent,
      tool: event.tool ?? 'search_business_directory',
      status: found > 0 ? 'done' : 'warning',
      summary:
        found > 0
          ? `${found} kandidat bisnis ditemukan via ${sourceLabel}${payload.cacheHit ? ' (cache hit)' : ''}.`
          : `Tidak ditemukan kandidat bisnis yang cocok via ${sourceLabel}.`,
      payload,
    };
  }

  if (event.type === 'LEAD_AUDITED') {
    const name = String(payload.companyName ?? 'Mitra');
    const score = Number(payload.score ?? 0);
    const qualified = Boolean(payload.qualified);
    return {
      id: `sse-${index}-audit`,
      timestamp,
      agent,
      tool: event.tool ?? 'evaluate_partner_rubric',
      status: qualified ? 'done' : 'warning',
      summary: qualified
        ? `${name} lolos kualifikasi (${score}/100).`
        : `${name} tidak lolos ambang seleksi (${score}/100).`,
      payload,
    };
  }

  if (event.type === 'DOC_READY') {
    const name = String(payload.companyName ?? 'Mitra');
    const docMode = String(payload.docMode ?? 'DOKUMEN');
    return {
      id: `sse-${index}-doc`,
      timestamp,
      agent,
      tool: event.tool ?? 'prepare_cooperation_doc',
      status: 'done',
      summary: `Dokumen ${docMode} siap untuk ${name}.`,
      payload,
    };
  }

  if (event.type === 'DRAFT_STAGED') {
    const name = String(payload.companyName ?? 'Mitra');
    const channel = String(payload.channel ?? 'WHATSAPP');
    return {
      id: `sse-${index}-outreach`,
      timestamp,
      agent,
      tool: event.tool ?? 'stage_outreach_draft',
      status: 'done',
      summary: `Draf ${channel} untuk ${name} masuk antrean PENDING_APPROVAL (Hard Lock FR-03).`,
      payload,
    };
  }

  if (event.type === 'COMPLETE') {
    const qualified = Number(payload.qualifiedCount ?? 0);
    const disqualified = Number(payload.disqualifiedCount ?? 0);
    const failed = Number(payload.failedCount ?? 0);
    const customMsg = typeof payload.message === 'string' ? payload.message : null;
    return {
      id: `sse-${index}-complete`,
      timestamp,
      agent: 'Orchestrator',
      tool: 'pipeline_complete',
      status: failed > 0 ? 'warning' : 'done',
      summary:
        customMsg ??
        `Pipeline selesai: ${qualified} mitra lolos, ${disqualified} gugur${failed > 0 ? `, ${failed} gagal` : ''}.`,
      payload,
    };
  }

  return {
    id: `sse-${index}-error`,
    timestamp,
    agent,
    tool: event.tool ?? 'pipeline_error',
    status: 'error',
    summary: String(payload.message ?? 'Terjadi galat pada eksekusi agen.'),
    payload,
  };
}

export interface UseAgentStreamOptions {
  runId: string | null;
  workspaceId: string | null;
  enabled?: boolean;
  onComplete?: (summary: StreamTerminalSummary) => void;
  onError?: (error: StreamErrorInfo) => void;
}

export function useAgentStream(options: UseAgentStreamOptions) {
  const { runId, workspaceId, enabled = true, onComplete, onError } = options;

  const [steps, setSteps] = useState<TraceStepItem[]>([]);
  const [rubric, setRubric] = useState<ValidDynamicRubric | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [streamError, setStreamError] = useState<StreamErrorInfo | null>(null);
  const [terminalSummary, setTerminalSummary] = useState<StreamTerminalSummary | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const replayTimersRef = useRef<number[]>([]);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  onCompleteRef.current = onComplete;
  onErrorRef.current = onError;

  const clearReplayTimers = useCallback(() => {
    replayTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    replayTimersRef.current = [];
  }, []);

  const closeStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const resetStream = useCallback(() => {
    closeStream();
    clearReplayTimers();
    setIsReplaying(false);
    setSteps([]);
    setRubric(null);
    setStreamError(null);
    setTerminalSummary(null);
  }, [clearReplayTimers, closeStream]);

  const startReplay = useCallback(
    (
      events: SseAgentEvent[],
      replayOptions: { intervalMs?: number; onFinished?: () => void } = {},
    ) => {
      closeStream();
      clearReplayTimers();
      setSteps([]);
      setStreamError(null);
      setTerminalSummary(null);

      if (events.length === 0) {
        setIsReplaying(false);
        replayOptions.onFinished?.();
        return;
      }

      setIsReplaying(true);
      const intervalMs = replayOptions.intervalMs ?? 380;

      events.forEach((event, index) => {
        const timerId = window.setTimeout(() => {
          const parsedRubric = extractRubricFromSseEvent(event);
          if (parsedRubric) {
            setRubric(parsedRubric);
          }

          setSteps((prev) => [...prev, sseEventToTraceStep(event, index)]);

          if (event.type === 'COMPLETE') {
            const payload = event.payload ?? {};
            setTerminalSummary({
              status: (payload.status as RunStatus) ?? 'COMPLETED',
              qualifiedCount: Number(payload.qualifiedCount ?? 0),
              disqualifiedCount: Number(payload.disqualifiedCount ?? 0),
              failedCount: Number(payload.failedCount ?? 0),
              dataSource: payload.dataSource as DataSource | undefined,
              emptyReason: payload.emptyReason as StreamTerminalSummary['emptyReason'],
              message: typeof payload.message === 'string' ? payload.message : undefined,
              estimatedCostIdr:
                typeof payload.estimatedCostIdr === 'number'
                  ? payload.estimatedCostIdr
                  : undefined,
              durationMs:
                typeof payload.durationMs === 'number' ? payload.durationMs : undefined,
            });
          } else if (event.type === 'ERROR') {
            setStreamError({
              code: String(event.payload.code ?? 'INTERNAL_ERROR'),
              message: String(event.payload.message ?? 'Eksekusi agen gagal.'),
              action:
                typeof event.payload.action === 'string' ? event.payload.action : undefined,
            });
          }

          if (index === events.length - 1) {
            setIsReplaying(false);
            replayOptions.onFinished?.();
          }
        }, (index + 1) * intervalMs);

        replayTimersRef.current.push(timerId);
      });
    },
    [clearReplayTimers, closeStream],
  );

  useEffect(() => {
    if (!enabled || !runId || !workspaceId) {
      return;
    }

    clearReplayTimers();
    setIsReplaying(false);
    setSteps([]);
    setRubric(null);
    setStreamError(null);
    setTerminalSummary(null);
    setIsStreaming(true);

    const streamUrl = buildWorkspaceUrl(`/api/agents/runs/${runId}/stream`, workspaceId);
    const source = new EventSource(streamUrl);
    eventSourceRef.current = source;
    let eventIndex = 0;
    let receivedTerminal = false;

    source.onmessage = (messageEvent) => {
      try {
        const rawJson: unknown = JSON.parse(messageEvent.data);
        const parsed = SseAgentEventSchema.safeParse(rawJson);
        if (!parsed.success) return;

        const event = parsed.data;
        const currentIndex = eventIndex;
        eventIndex += 1;

        const extractedRubric = extractRubricFromSseEvent(event);
        if (extractedRubric) {
          setRubric(extractedRubric);
        }

        setSteps((prev) => [...prev, sseEventToTraceStep(event, currentIndex)]);

        if (event.type === 'COMPLETE') {
          receivedTerminal = true;
          const payload = event.payload ?? {};
          const summary: StreamTerminalSummary = {
            status: (payload.status as RunStatus) ?? 'COMPLETED',
            qualifiedCount: Number(payload.qualifiedCount ?? 0),
            disqualifiedCount: Number(payload.disqualifiedCount ?? 0),
            failedCount: Number(payload.failedCount ?? 0),
            dataSource: payload.dataSource as DataSource | undefined,
            emptyReason: payload.emptyReason as StreamTerminalSummary['emptyReason'],
            message: typeof payload.message === 'string' ? payload.message : undefined,
            estimatedCostIdr:
              typeof payload.estimatedCostIdr === 'number'
                ? payload.estimatedCostIdr
                : undefined,
            durationMs:
              typeof payload.durationMs === 'number' ? payload.durationMs : undefined,
          };
          setTerminalSummary(summary);
          closeStream();
          onCompleteRef.current?.(summary);
        } else if (event.type === 'ERROR') {
          receivedTerminal = true;
          const errInfo: StreamErrorInfo = {
            code: String(event.payload.code ?? 'INTERNAL_ERROR'),
            message: String(event.payload.message ?? 'Eksekusi agen gagal.'),
            action:
              typeof event.payload.action === 'string' ? event.payload.action : undefined,
          };
          setStreamError(errInfo);
          closeStream();
          onErrorRef.current?.(errInfo);
        }
      } catch {
        // Ignore malformed SSE chunks safely.
      }
    };

    source.onerror = () => {
      if (!receivedTerminal) {
        const fallbackErr: StreamErrorInfo = {
          code: 'STREAM_DISCONNECTED',
          message:
            'Koneksi Live Trace terputus sebelum selesai. Periksa riwayat run untuk status akhir.',
        };
        setStreamError(fallbackErr);
        closeStream();
        onErrorRef.current?.(fallbackErr);
      } else {
        closeStream();
      }
    };

    return () => {
      source.close();
      if (eventSourceRef.current === source) {
        eventSourceRef.current = null;
      }
      setIsStreaming(false);
    };
  }, [clearReplayTimers, closeStream, enabled, runId, workspaceId]);

  useEffect(
    () => () => {
      closeStream();
      clearReplayTimers();
    },
    [clearReplayTimers, closeStream],
  );

  return {
    steps,
    rubric,
    isStreaming,
    isReplaying,
    streamError,
    terminalSummary,
    startReplay,
    resetStream,
    closeStream,
  };
}
