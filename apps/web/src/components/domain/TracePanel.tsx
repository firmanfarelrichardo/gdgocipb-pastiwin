import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  TriangleAlert,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';

export interface TraceStepItem {
  id: string;
  timestamp: string;
  agent: string;
  tool: string;
  status: 'done' | 'running' | 'warning' | 'error';
  summary: string;
  payload: Record<string, unknown>;
}

export function TracePanel({
  steps,
  isLive = false,
}: {
  steps: TraceStepItem[];
  isLive?: boolean;
}) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const toggleJson = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (steps.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] bg-panel-muted/50 px-4 py-8 text-center text-xs text-ink-muted">
        Belum ada jejak eksekusi.
      </div>
    );
  }

  return (
    <ol className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-[9px] before:top-3 before:w-px before:bg-[rgba(55,53,47,0.12)]">
      {steps.map((step) => {
        const expanded = Boolean(openIds[step.id]);
        return (
          <motion.li
            key={step.id}
            initial={isLive ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 26 }}
            className="relative rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3.5 shadow-surface-1"
          >
            <span
              className="absolute -left-[22px] top-4 flex h-4 w-4 items-center justify-center rounded-full bg-white"
              aria-hidden="true"
            >
              {step.status === 'running' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              ) : step.status === 'error' ? (
                <AlertCircle className="h-3.5 w-3.5 text-status-dangerText" />
              ) : step.status === 'warning' ? (
                <TriangleAlert className="h-3.5 w-3.5 text-status-cautionText" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              )}
            </span>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Badge variant="pastelSage" className="text-[11px]">
                  {step.agent}
                </Badge>
                <code className="truncate font-mono text-[11.5px] text-ink-secondary">
                  {step.tool}
                </code>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  {step.timestamp}
                </span>
                <button
                  type="button"
                  onClick={() => toggleJson(step.id)}
                  aria-expanded={expanded}
                  className="inline-flex items-center gap-1 rounded-full bg-panel-muted px-2 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:bg-pastel-sage hover:text-rail"
                >
                  <span>JSON</span>
                  {expanded ? (
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-ink-primary">{step.summary}</p>

            {expanded ? (
              <pre className="mt-2.5 overflow-x-auto rounded-xl bg-panel-muted p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                {JSON.stringify(step.payload, null, 2)}
              </pre>
            ) : null}
          </motion.li>
        );
      })}
    </ol>
  );
}
