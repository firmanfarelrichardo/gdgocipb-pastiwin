import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function ApprovalsPage() {
  return (
    <RoutePlaceholder
      title="Batch Human"
      accentWord="Approval Gate"
      routePattern="/approvals"
      moduleName="Persetujuan & Kirim"
      owner="Dev 3"
      taskId="D3-08"
      summary="Antrean draf PENDING_APPROVAL dengan tampilan split-screen, edit pesan manual, Reject & Regenerate (maks. 2x revisi), serta pengiriman massal Approve & Kirim Terpilih."
    />
  );
}

