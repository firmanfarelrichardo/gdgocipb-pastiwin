import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function RunDetailPage() {
  return (
    <RoutePlaceholder
      title="Run Trace &"
      accentWord="Replay"
      routePattern="/runs/:id"
      moduleName="Operasional Inti"
      owner="Dev 2"
      taskId="D2-10"
      summary="Inspeksi mendalam Rubrik Kualifikasi Dinamis, dekomposisi sub-tugas, timeline argumen & hasil tool call, serta fitur Replay Trace tanpa memanggil LLM."
    />
  );
}

