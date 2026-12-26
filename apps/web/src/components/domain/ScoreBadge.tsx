import { Badge } from '@/components/ui/badge';

export function ScoreBadge({
  score,
  threshold = 65,
}: {
  score: number;
  threshold?: number;
}) {
  const variant =
    score >= threshold ? 'pastelSage' : score >= threshold - 15 ? 'pastelButter' : 'danger';

  return (
    <Badge variant={variant} className="font-mono tabular-nums">
      {score}/100
    </Badge>
  );
}
