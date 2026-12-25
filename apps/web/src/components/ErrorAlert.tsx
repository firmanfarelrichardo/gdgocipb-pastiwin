import {
  WorkspaceSettingsResponseSchema,
  type ApiErrorCode,
} from '@temuinrekan/shared';
import { AlertCircle, Loader2, RotateCw, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

export interface ErrorAlertProps {
  title?: string;
  message: string;
  code?: ApiErrorCode | string;
  onRetry?: () => void;
  retryLabel?: string;
  onSwitchedToSystemAi?: () => void;
}

export function ErrorAlert({
  title = 'Gagal memuat data',
  message,
  code,
  onRetry,
  retryLabel = 'Coba Lagi',
  onSwitchedToSystemAi,
}: ErrorAlertProps) {
  const { workspaceId, refreshWorkspace } = useWorkspace();
  const [isSwitching, setIsSwitching] = useState(false);

  const isByokError = code === 'BYOK_INVALID_KEY';
  const isRateLimited = code === 'RATE_LIMIT_EXCEEDED';

  const handleFallbackToSystemAi = async () => {
    if (!workspaceId) return;
    setIsSwitching(true);
    try {
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: { byok_enabled: false },
        schema: WorkspaceSettingsResponseSchema,
      });
      await refreshWorkspace();
      toast.success('Berhasil kembali ke System AI.');
      onSwitchedToSystemAi?.();
    } catch (err) {
      toast.error(
        isApiClientError(err) ? err.message : 'Gagal mengalihkan ke System AI.',
      );
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#DC3D35]/25 bg-status-dangerBg/70 p-4 text-status-dangerText"
    >
      <div className="flex items-start gap-3">
        {isByokError ? (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-primary">{message}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {onRetry ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onRetry}
                className="min-h-[40px] rounded-full bg-white text-ink-primary sm:min-h-[34px]"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{retryLabel}</span>
              </Button>
            ) : null}

            {isByokError && workspaceId ? (
              <Button
                type="button"
                size="sm"
                disabled={isSwitching}
                onClick={() => void handleFallbackToSystemAi()}
                className="min-h-[40px] rounded-full sm:min-h-[34px]"
              >
                {isSwitching ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Mengalihkan...</span>
                  </>
                ) : (
                  <span>Kembali ke System AI</span>
                )}
              </Button>
            ) : null}

            {isRateLimited ? (
              <>
                <Button
                  asChild
                  size="sm"
                  variant="secondary"
                  className="min-h-[40px] rounded-full bg-white text-ink-primary sm:min-h-[34px]"
                >
                  <Link to="/runs">Buka Replay Trace</Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="min-h-[40px] rounded-full sm:min-h-[34px]"
                >
                  <Link to="/settings">Aktifkan BYOK</Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
