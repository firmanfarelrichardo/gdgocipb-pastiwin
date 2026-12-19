import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function RunsHistoryPage() {
  return (
    <RoutePlaceholder
      title="Agent Run"
      accentWord="History"
      routePattern="/runs"
      moduleName="Operasional Inti"
      owner="Dev 2"
      taskId="D2-10"
      summary="Daftar riwayat seluruh sesi eksekusi agen beserta status, sumber data, sumber model (SYSTEM/BYOK), durasi, dan estimasi biaya Rupiah."
    />
  );
}

