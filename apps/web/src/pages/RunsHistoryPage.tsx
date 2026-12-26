import { AgentRunSummarySchema, type AgentRunSummary, type RunStatus } from '@temuinrekan/shared';
import { AlertCircle, History, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FeatureIcon } from '@/components/brand';
import {
  DataSourceBadge,
  DocModeBadge,
  RunStatusDot,
} from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Button } from '@/components/ui/button';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function RunsHistoryPage() {
  const { workspaceId } = useWorkspace();
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | RunStatus>('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await apiFetch('/api/agents/runs', {
        workspaceId,
        schema: AgentRunSummarySchema.array(),
      });
      setRuns(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memuat riwayat eksekusi agen.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const filtered = useMemo(
    () => (statusFilter === 'ALL' ? runs : runs.filter((run) => run.status === statusFilter)),
    [runs, statusFilter],
  );
  const runsPagination = usePagination(filtered, 8);

  const completedCount = useMemo(
    () => runs.filter((r) => r.status === 'COMPLETED').length,
    [runs],
  );
  const totalCost = useMemo(
    () => runs.reduce((acc, r) => acc + Number(r.estimated_cost_idr ?? 0), 0),
    [runs],
  );

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Agent Run History"
        subtitle="Masuk untuk meninjau riwayat eksekusi agen, biaya Rupiah, dan memutar Replay Trace tanpa memanggil LLM."
        iconName="feature-live-trace"
      />
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-live-trace" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Agent Run History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => void loadRuns()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan</span>
          </Button>
          <Button asChild size="sm" className="rounded-full px-4">
            <Link to="/command-center">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Eksekusi Baru</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact Pastel Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-[20px] bg-pastel-lavender p-4">
          <p className="text-xs font-medium text-[#4C3861]">Total Run</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rail">
            {runs.length}
          </p>
        </div>
        <div className="rounded-[20px] bg-pastel-sage p-4">
          <p className="text-xs font-medium text-[#1E4B35]">Selesai Penuh</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rail">
            {completedCount}
          </p>
        </div>
        <div className="rounded-[20px] bg-pastel-sky p-4">
          <p className="text-xs font-medium text-[#1E4A66]">Akumulasi Biaya</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rail">
            Rp {idr.format(totalCost)}
          </p>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/50 p-4 text-sm text-status-dangerText"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadRuns()}>
            Coba Lagi
          </Button>
        </div>
      ) : null}

      {/* Filter Bar + Clean Table */}
      <div className="space-y-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'COMPLETED', label: 'Selesai' },
              { id: 'PARTIAL_SUCCESS', label: 'Parsial' },
              { id: 'RUNNING', label: 'Berjalan' },
              { id: 'FAILED', label: 'Gagal' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === item.id
                  ? 'bg-rail text-white'
                  : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#E9EFE8]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-primary">
              <History className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-primary">
              Belum ada riwayat eksekusi yang cocok
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Jalankan pencarian mitra pertama Anda di Command Center untuk merekam trace.
            </p>
            <Button asChild size="sm" className="mt-4 rounded-full">
              <Link to="/command-center">Buka Command Center</Link>
            </Button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-3">Mode</TableHead>
                  <TableHead className="px-3">Target Prompt</TableHead>
                  <TableHead className="px-3">Sumber</TableHead>
                  <TableHead className="px-3">Status</TableHead>
                  <TableHead className="px-3 text-right">Durasi</TableHead>
                  <TableHead className="px-3 text-right">Biaya</TableHead>
                  <TableHead className="px-3 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runsPagination.paginatedItems.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="whitespace-nowrap px-3">
                      <DocModeBadge mode={run.doc_mode} />
                    </TableCell>
                    <TableCell className="max-w-[260px] px-3">
                      <p className="truncate font-medium text-ink-primary" title={run.goal_prompt}>
                        {run.goal_prompt}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {dateFmt.format(new Date(run.created_at))} · {run.model_source} ({run.model_used})
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3">
                      <DataSourceBadge source={run.data_source} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3">
                      <RunStatusDot status={run.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-ink-secondary">
                      {run.duration_ms !== null
                        ? `${(run.duration_ms / 1000).toFixed(1).replace('.', ',')} dtk`
                        : '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-ink-primary">
                      Rp {idr.format(run.estimated_cost_idr)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 text-right">
                      <Button asChild variant="ghost" size="sm" className="h-8 rounded-full px-3 text-xs">
                        <Link to={`/runs/${run.id}`}>Replay</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <PaginationBar
              currentPage={runsPagination.currentPage}
              totalPages={runsPagination.totalPages}
              onPageChange={runsPagination.setCurrentPage}
              className="mt-4"
            />
          </div>
        )}
      </div>
    </div>
  );
}
