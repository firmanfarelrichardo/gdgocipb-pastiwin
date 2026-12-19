import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function SettingsPage() {
  return (
    <RoutePlaceholder
      title="Workspace &"
      accentWord="BYOK Settings"
      routePattern="/settings"
      moduleName="Konfigurasi"
      owner="Dev 1"
      taskId="D1-06"
      summary="Pengaturan profil bisnis pengirim, test_email, serta konfigurasi API Key & model BYOK (terenkripsi AES-256-GCM) lengkap dengan tombol Test Connection."
    />
  );
}

