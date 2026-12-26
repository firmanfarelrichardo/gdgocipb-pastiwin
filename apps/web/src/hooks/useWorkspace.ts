import {
  WorkspaceResetResponseSchema,
  WorkspaceSettingsResponseSchema,
  WorkspaceSummaryResponseSchema,
  type ModelSource,
  type WorkspacePublic,
  type WorkspaceSummaryResponse,
} from '@temuinrekan/shared';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import {
  apiFetch,
  getStoredWorkspaceId,
  isApiClientError,
  setStoredWorkspaceId,
  type ApiClientError,
} from '@/lib/api';

export interface WorkspaceContextValue {
  workspaceId: string | null;
  workspace: WorkspacePublic | null;
  summary: WorkspaceSummaryResponse | null;
  pendingApprovalCount: number;
  modelSource: ModelSource;
  isLoading: boolean;
  isResetting: boolean;
  error: ApiClientError | null;
  setSession: (workspaceId: string, initialWorkspace?: Partial<WorkspacePublic>) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  resetDemo: () => Promise<boolean>;
  logout: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function normalizePartialWorkspace(
  workspaceId: string,
  partial?: Partial<WorkspacePublic>,
): WorkspacePublic | null {
  if (!partial) return null;
  return {
    id: workspaceId,
    business_name: partial.business_name ?? 'Workspace Demo',
    business_type: partial.business_type ?? 'Bisnis B2B',
    owner_name: partial.owner_name ?? 'Pengguna Demo',
    contact_info: partial.contact_info ?? '-',
    test_email: partial.test_email ?? null,
    business_context_json: partial.business_context_json,
    chat_persona_config_json: partial.chat_persona_config_json,
    byok_enabled: partial.byok_enabled ?? false,
    byok_provider: partial.byok_provider ?? null,
    byok_api_key_masked: partial.byok_api_key_masked ?? null,
    byok_reasoning_model: partial.byok_reasoning_model ?? null,
    byok_fast_model: partial.byok_fast_model ?? null,
    is_demo: partial.is_demo ?? true,
    user_id: partial.user_id ?? null,
    created_at: partial.created_at,
    updated_at: partial.updated_at,
  };
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(() => getStoredWorkspaceId());
  const [workspace, setWorkspace] = useState<WorkspacePublic | null>(null);
  const [summary, setSummary] = useState<WorkspaceSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  const clearSessionState = useCallback(() => {
    setStoredWorkspaceId(null);
    setWorkspaceId(null);
    setWorkspace(null);
    setSummary(null);
    setError(null);
  }, []);

  const fetchWorkspaceState = useCallback(
    async (activeId: string | null) => {
      if (!activeId) {
        setWorkspace(null);
        setSummary(null);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);

      const [settingsResult, summaryResult] = await Promise.allSettled([
        apiFetch('/api/workspace/settings', {
          workspaceId: activeId,
          schema: WorkspaceSettingsResponseSchema,
        }),
        apiFetch('/api/workspace/summary', {
          workspaceId: activeId,
          schema: WorkspaceSummaryResponseSchema,
        }),
      ]);

      let unauthorizedError: ApiClientError | null = null;
      let latestError: ApiClientError | null = null;

      if (settingsResult.status === 'fulfilled') {
        setWorkspace(settingsResult.value.workspace);
      } else if (isApiClientError(settingsResult.reason)) {
        if (settingsResult.reason.isUnauthorized) {
          unauthorizedError = settingsResult.reason;
        } else if (settingsResult.reason.status !== 404) {
          latestError = settingsResult.reason;
        }
      }

      if (summaryResult.status === 'fulfilled') {
        setSummary(summaryResult.value);
      } else if (isApiClientError(summaryResult.reason)) {
        if (summaryResult.reason.isUnauthorized) {
          unauthorizedError = summaryResult.reason;
        } else if (summaryResult.reason.status !== 404) {
          latestError = summaryResult.reason;
        }
      }

      if (unauthorizedError) {
        clearSessionState();
        setError(unauthorizedError);
      } else {
        setError(latestError);
      }

      setIsLoading(false);
    },
    [clearSessionState],
  );

  useEffect(() => {
    void fetchWorkspaceState(workspaceId);
  }, [workspaceId, fetchWorkspaceState]);

  const refreshWorkspace = useCallback(async () => {
    await fetchWorkspaceState(workspaceId);
  }, [fetchWorkspaceState, workspaceId]);

  const refreshPendingCount = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const nextSummary = await apiFetch('/api/workspace/summary', {
        workspaceId,
        schema: WorkspaceSummaryResponseSchema,
      });
      setSummary(nextSummary);
    } catch (err) {
      if (isApiClientError(err)) {
        if (err.isUnauthorized) {
          clearSessionState();
        }
        if (err.status !== 404) {
          setError(err);
        }
      }
    }
  }, [clearSessionState, workspaceId]);

  const setSession = useCallback(
    async (nextWorkspaceId: string, initialWorkspace?: Partial<WorkspacePublic>) => {
      const trimmed = nextWorkspaceId.trim();
      if (!trimmed) return;
      setStoredWorkspaceId(trimmed);
      setWorkspaceId(trimmed);
      if (initialWorkspace) {
        setWorkspace((prev) => normalizePartialWorkspace(trimmed, { ...prev, ...initialWorkspace }));
      }
      await fetchWorkspaceState(trimmed);
    },
    [fetchWorkspaceState],
  );

  const resetDemo = useCallback(async (): Promise<boolean> => {
    if (!workspaceId) {
      toast.info('Belum ada sesi workspace aktif. Masuk lewat 1-Click Judge Login di /login.');
      return false;
    }

    setIsResetting(true);
    try {
      const result = await apiFetch('/api/workspace/reset', {
        method: 'POST',
        workspaceId,
        schema: WorkspaceResetResponseSchema,
      });
      await fetchWorkspaceState(workspaceId);
      toast.success(`Data demo direset (${result.seededLeads} mitra contoh siap dipakai).`);
      return true;
    } catch (err) {
      if (isApiClientError(err)) {
        setError(err);
        if (err.status === 404) {
          toast.info('Endpoint POST /api/workspace/reset akan aktif pada branch D1-05.');
        } else {
          toast.error(err.message);
        }
      } else {
        toast.error('Gagal mereset data demo.');
      }
      return false;
    } finally {
      setIsResetting(false);
    }
  }, [fetchWorkspaceState, workspaceId]);

  const logout = useCallback(() => {
    clearSessionState();
    toast.success('Sesi workspace telah ditutup.');
  }, [clearSessionState]);

  const pendingApprovalCount = summary?.counts.pendingApprovals ?? 0;
  const modelSource: ModelSource =
    workspace?.byok_enabled || summary?.aiConfig.byokEnabled ? 'BYOK' : 'SYSTEM';

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspaceId,
      workspace,
      summary,
      pendingApprovalCount,
      modelSource,
      isLoading,
      isResetting,
      error,
      setSession,
      refreshWorkspace,
      refreshPendingCount,
      resetDemo,
      logout,
    }),
    [
      workspaceId,
      workspace,
      summary,
      pendingApprovalCount,
      modelSource,
      isLoading,
      isResetting,
      error,
      setSession,
      refreshWorkspace,
      refreshPendingCount,
      resetDemo,
      logout,
    ],
  );

  return createElement(WorkspaceContext.Provider, { value }, children);
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace harus dipanggil di dalam <WorkspaceProvider>.');
  }
  return context;
}
