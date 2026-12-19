import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function DashboardPage() {
  return (
    <RoutePlaceholder
      title="Executive"
      accentWord="Dashboard"
      routePattern="/dashboard"
      moduleName="Operasional Inti"
      owner="Dev 1"
      taskId="D1-07"
      summary="Ringkasan KPI mitra B2B dari GET /api/workspace/summary, indikator sumber AI (System AI / BYOK), kuota harian, dan 5 eksekusi agen terakhir."
    />
  );
}

