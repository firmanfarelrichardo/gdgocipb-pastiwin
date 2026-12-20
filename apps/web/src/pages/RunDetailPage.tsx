import { ArrowLeft, CheckCircle2, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { RubricCard } from '@/components/domain/RubricCard';
import {
  DataSourceBadge,
  DocModeBadge,
  RunStatusDot,
} from '@/components/domain/StatusBadge';
import { TracePanel } from '@/components/domain/TracePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDemoData, type TraceStep } from '@/mocks/demoStore';

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function RunDetailPage() {
  const { id } = useParams();
  const { runs } = useDemoData();
  const run = runs.find((item) => item.id === id) ?? runs[0];

  const [steps, setSteps] = useState<TraceStep[]>(run?.trace ?? []);
  const [isReplaying, setIsReplaying] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setSteps(run?.trace ?? []);
    setIsReplaying(false);
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [run]);

  if (!run) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-2xl font-medium">Run tidak ditemukan</h1>
        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to="/runs">Kembali ke Riwayat</Link>
        </Button>
      </div>
    );
  }

  const handleReplay = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setSteps([]);
    setIsReplaying(true);

    run.trace.forEach((step, idx) => {
      const t = window.setTimeout(() => {
        setSteps((prev) => [...prev, step]);
        if (idx === run.trace.length - 1) {
          setIsReplaying(false);
          toast.success('Replay Trace selesai (0 call LLM).');
        }
      }, (idx + 1) * 420);
      timersRef.current.push(t);
    });
  };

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
              {run.model_used}
            </Badge>
            <Badge variant="outline" className="rounded-full font-mono text-[11px] tabular-nums">
              {(run.duration_ms / 1000).toFixed(1).replace('.', ',')} dtk · Rp {idr.format(run.estimated_cost_idr)}
            </Badge>
          </div>
        </div>

        <Button
          type="button"
          onClick={handleReplay}
          disabled={isReplaying}
          className="rounded-full px-5"
        >
          <RotateCw
            className={`h-4 w-4 ${isReplaying ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isReplaying ? 'Memutar Replay...' : 'Replay Trace'}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-5">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">Dynamic Qualification Rubric</h2>
              <Badge variant="pastelSage" className="font-mono text-[11px]">
                100 pts
              </Badge>
            </div>
            <RubricCard rubric={run.rubric} threshold={run.score_threshold} />
          </div>

          <div className="rounded-[22px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink-primary">Dekomposisi Sub-Tugas</h2>
            <ul className="space-y-2">
              {run.rubric.subtasks.map((task) => (
                <li key={task} className="flex items-start gap-2 text-xs text-ink-secondary">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{task}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="min-w-0 xl:col-span-7">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">Timeline Tool Calling</h2>
              <span className="font-mono text-[11px] text-ink-muted">
                {steps.length}/{run.trace.length} langkah
              </span>
            </div>
            <TracePanel steps={steps} isLive={isReplaying} />
          </div>
        </div>
      </div>
    </div>
  );
}
