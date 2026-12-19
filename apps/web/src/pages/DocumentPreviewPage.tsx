import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function DocumentPreviewPage() {
  return (
    <RoutePlaceholder
      title="Document"
      accentWord="Previewer"
      routePattern="/documents/:id"
      moduleName="Dokumen B2B"
      owner="Dev 3"
      taskId="D3-06"
      summary="Pratinjau dokumen kerja sama atau proposal PDF/DOCX, rincian variabel template Mode 2 atau pemetaan paket solusi Mode 3, serta tautan unduh berkas."
    />
  );
}

