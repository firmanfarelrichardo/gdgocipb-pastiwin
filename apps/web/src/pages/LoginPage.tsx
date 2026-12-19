import { RoutePlaceholder } from '@/components/RoutePlaceholder';

export function LoginPage() {
  return (
    <RoutePlaceholder
      title="Login &"
      accentWord="Register"
      routePattern="/login"
      moduleName="Publik & Akses"
      owner="Dev 1"
      taskId="D1-06"
      summary="Akses 1-Click Judge Login dengan isolasi workspace_id terpisah serta form login/registrasi standar akun Supabase Auth."
    />
  );
}

