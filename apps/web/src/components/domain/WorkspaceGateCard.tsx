import { WorkspaceAuthSessionResponseSchema } from '@temuinrekan/shared';
import { Loader2, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BRAND_VISUAL_ASSETS,
  FeatureIcon,
  type FeatureIconName,
} from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

export interface WorkspaceGateCardProps {
  title: string;
  subtitle: string;
  iconName?: FeatureIconName;
}

export function WorkspaceGateCard({
  title,
  subtitle,
  iconName = 'feature-command-center',
}: WorkspaceGateCardProps) {
  const { setSession } = useWorkspace();
  const [isLoading, setIsLoading] = useState(false);

  const handleJudgeLogin = async () => {
    setIsLoading(true);
    try {
      const session = await apiFetch('/api/workspace/judge-login', {
        method: 'POST',
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await setSession(session.workspaceId, session.workspace);
      toast.success('Workspace demo siap digunakan.');
    } catch (err) {
      if (isApiClientError(err)) {
        toast.error(err.message);
      } else {
        toast.error('Gagal menginisialisasi sesi juri.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex items-center gap-2.5">
        <FeatureIcon name={iconName} framed size={22} />
        <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
          {title}
        </h1>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8">
          <img
            src={BRAND_VISUAL_ASSETS.emptyStateWorkspace.src}
            width={BRAND_VISUAL_ASSETS.emptyStateWorkspace.width}
            height={BRAND_VISUAL_ASSETS.emptyStateWorkspace.height}
            alt={BRAND_VISUAL_ASSETS.emptyStateWorkspace.alt}
            decoding="async"
            className="h-auto w-44 shrink-0 rounded-xl bg-white"
          />
          <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink-primary">
                Mulai Sesi Workspace Terisolasi
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">{subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <Button onClick={() => void handleJudgeLogin()} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menyiapkan Workspace...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Masuk sebagai Juri (1-Click)</span>
                  </>
                )}
              </Button>
              <Button asChild variant="secondary">
                <Link to="/login">Masuk dengan Akun</Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
