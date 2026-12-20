import { Badge } from '@/components/ui/badge';
import type { DynamicRubric, RubricEvaluationItem } from '@/mocks/demoStore';

interface RubricCardProps {
  rubric?: DynamicRubric;
  evaluation?: RubricEvaluationItem[];
  threshold?: number;
}

export function RubricCard({ rubric, evaluation, threshold }: RubricCardProps) {
  if (evaluation && evaluation.length > 0) {
    return (
      <div className="space-y-4">
        {evaluation.map((item) => {
          const pct = item.max_weight > 0 ? Math.min(100, Math.round((item.awarded_score / item.max_weight) * 100)) : 0;
          return (
            <div key={item.criterion_id} className="space-y-2 rounded-2xl border border-[rgba(55,53,47,0.07)] bg-panel-muted/60 p-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-ink-primary">{item.criterion_name}</span>
                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-primary-hover">
                  {item.awarded_score}/{item.max_weight} pts
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-pastel-sage">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
              <blockquote className="border-l-2 border-primary/60 pl-3 text-xs leading-relaxed text-ink-secondary">
                {item.evidence}
              </blockquote>
            </div>
          );
        })}
      </div>
    );
  }

  if (!rubric) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {rubric.hard_filters.map((filter) => (
            <Badge key={filter.field} variant="outline" className="rounded-full font-mono text-[11px]">
              {filter.field}: {filter.expected}
            </Badge>
          ))}
        </div>
        {threshold !== undefined ? (
          <Badge variant="pastelSage" className="font-mono text-[11px]">
            Ambang &gt;= {threshold}
          </Badge>
        ) : null}
      </div>

      <div className="space-y-2.5">
        {rubric.weighted_criteria.map((criterion) => (
          <div key={criterion.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-ink-primary">{criterion.name}</span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-primary-hover">
                {criterion.weight} pts
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-pastel-sage">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, criterion.weight * 2)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
