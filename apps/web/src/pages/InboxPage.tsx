import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function InboxPage() {
  return (
    <RoutePlaceholder
      title="Sandbox Inbox &"
      accentWord="Delivery Logs"
      routePattern="/inbox"
      moduleName="Persetujuan & Kirim"
      owner="Dev 3"
      taskId="D3-09"
      summary="Log bukti pengiriman nyata berstatus SENT dan riwayat REJECTED, inspektor payload JSON Sandbox, status email uji test_email, serta tombol pratinjau wa.me."
    />
  );
}

