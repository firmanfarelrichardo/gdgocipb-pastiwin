import {
  AgentRunReplayResponseSchema,
  type AgentRunReplayResponse,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { RubricCard } from '@/components/domain/RubricCard';
import {
  DataSourceBadge,
  DocModeBadge,
  RunStatusDot,
} from '@/components/domain/StatusBadge';
import { TracePanel } from '@/components/domain/TracePanel';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { sseEventToTraceStep, useAgentStream } from '@/hooks/useAgentStream';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function RunDetailPage() {
  const { id } = useParams();
  const { workspaceId } = useWorkspace();

  const [run, setRun] = useState<AgentRunReplayResponse['run'] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [hasReplayed, setHasReplayed] = useState(false);

  const {
    steps: replaySteps,
    isReplaying,
    startReplay,
    resetStream,
  } = useAgentStream({
    runId: null,
    workspaceId,
    enabled: false,
  });

  const loadRunDetail = useCallback(async () => {
    if (!workspaceId || !id) return;
    setIsLoading(true);
    setErrorMessage(null);
    setHasReplayed(false);
    resetStream();

    try {
      const response = await apiFetch(`/api/agents/runs/${id}/replay`, {
        workspaceId,
        schema: AgentRunReplayResponseSchema,
      });
      setRun(response.run);
    } catch (err) {
      if (isApiClientError(err)) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memuat detail eksekusi agen.');
      }
      setRun(null);
    } finally {
      setIsLoading(false);
    }
  }, [id, resetStream, workspaceId]);

  useEffect(() => {
    void loadRunDetail();
  }, [loadRunDetail]);

  const staticSteps = useMemo(
    () => (run ? run.tool_trace_json.map((ev, idx) => sseEventToTraceStep(ev, idx)) : []),
    [run],
  );

  const displayedSteps = hasReplayed ? replaySteps : staticSteps;

  const handleReplay = () => {
    if (!run || run.tool_trace_json.length === 0) {
      toast.info('Trace eksekusi masih kosong untuk diputar ulang.');
      return;
    }
    setHasReplayed(true);
    startReplay(run.tool_trace_json, {
      intervalMs: 380,
      onFinished: () => {
        toast.success('Replay Trace selesai (0 call LLM).');
      },
    });
  };

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Run Trace & Replay"
        subtitle="Masuk untuk memutar ulang Replay Trace dan memeriksa Dynamic Qualification Rubric."
        iconName="feature-live-trace"
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-w-0 space-y-6">
        <Skeleton className="h-10 w-2/3 rounded-xl bg-[#E9EFE8]" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Skeleton className="h-72 rounded-2xl bg-[#E9EFE8] xl:col-span-5" />
          <Skeleton className="h-72 rounded-2xl bg-[#E9EFE8] xl:col-span-7" />
        </div>
      </div>
    );
  }

  if (errorMessage || !run) {
    return (
      <div className="min-w-0 space-y-4">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/50 p-5 text-sm text-status-dangerText"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage ?? 'Run tidak ditemukan pada workspace aktif.'}</span>
          </span>
          <Button asChild variant="secondary" size="sm" className="rounded-full">
            <Link to="/runs">Kembali ke Riwayat</Link>
          </Button>
        </div>
      </div>
    );
  }

  const validRubric =
    run.dynamic_rubric_json && run.dynamic_rubric_json.is_valid_b2b_request
      ? run.dynamic_rubric_json
      : null;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            to="/runs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Agent Run History</span>
          </Link>
          <h1 className="font-serif text-[24px] font-medium leading-snug tracking-[-0.02em] sm:text-[28px]">
            {run.goal_prompt}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <RunStatusDot status={run.status} />
            <DocModeBadge mode={run.doc_mode} />
            <DataSourceBadge source={run.data_source} />
            <Badge variant="outline" className="rounded-full font-mono text-[11px]">
              {run.model_source} · {run.model_used}
            </Badge>
            <Badge variant="outline" className="rounded-full font-mono text-[11px] tabular-nums">
              {run.duration_ms !== null
                ? `${(run.duration_ms / 1000).toFixed(1).replace('.', ',')} dtk`
                : '-'}{' '}
              · Rp {idr.format(run.estimated_cost_idr)}
            </Badge>
          </div>
        </div>

        <Button
          type="button"
          onClick={handleReplay}
          disabled={isReplaying || run.tool_trace_json.length === 0}
          className="rounded-full px-5"
        >
          <RotateCw
            className={`h-4 w-4 ${isReplaying ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isReplaying ? 'Memutar Replay...' : 'Replay Trace (0 LLM)'}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-5">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">Dynamic Qualification Rubric</h2>
              <div className="flex items-center gap-2">
                {validRubric ? (
                  <Badge variant="pastelSage" className="font-mono text-[11px]">
                    100 pts
                  </Badge>
                ) : null}
                {run.dynamic_rubric_json ? (
                  <button
                    type="button"
                    onClick={() => setShowRawJson((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-full bg-panel-muted px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary hover:bg-pastel-sage hover:text-rail"
                  >
                    <span>JSON</span>
                    {showRawJson ? (
                      <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            {validRubric ? (
              <RubricCard rubric={validRubric} threshold={run.score_threshold} />
            ) : run.dynamic_rubric_json && !run.dynamic_rubric_json.is_valid_b2b_request ? (
              <p className="rounded-xl bg-status-cautionBg/70 p-3 text-xs text-status-cautionText">
                {run.dynamic_rubric_json.rejection_reason}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">Rubrik belum tersedia pada eksekusi ini.</p>
            )}

            {showRawJson && run.dynamic_rubric_json ? (
              <pre className="mt-3 overflow-x-auto rounded-xl bg-panel-muted p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                {JSON.stringify(run.dynamic_rubric_json, null, 2)}
              </pre>
            ) : null}
          </div>

          <div className="rounded-[22px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink-primary">Dekomposisi Sub-Tugas</h2>
            {run.subtasks_json.length === 0 ? (
              <p className="text-xs text-ink-muted">Tidak ada daftar sub-tugas.</p>
            ) : (
              <ul className="space-y-2">
                {run.subtasks_json.map((task) => (
                  <li key={task} className="flex items-start gap-2 text-xs text-ink-secondary">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{task}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="min-w-0 xl:col-span-7">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">Timeline Tool Calling</h2>
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                {displayedSteps.length}/{run.tool_trace_json.length} langkah
              </span>
            </div>
            <TracePanel steps={displayedSteps} isLive={isReplaying} />
          </div>
        </div>
      </div>
    </div>
  );
}
