import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FeatureIcon } from '@/components/brand';
import {
  DataSourceBadge,
  DocModeBadge,
  RunStatusDot,
} from '@/components/domain/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDemoData, type RunStatus } from '@/mocks/demoStore';

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function RunsHistoryPage() {
  const { runs } = useDemoData();
  const [statusFilter, setStatusFilter] = useState<'ALL' | RunStatus>('ALL');

  const filtered =
    statusFilter === 'ALL' ? runs : runs.filter((run) => run.status === statusFilter);
  const completedCount = runs.filter((r) => r.status === 'COMPLETED').length;
  const totalCost = runs.reduce((acc, r) => acc + r.estimated_cost_idr, 0);

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-live-trace" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Agent Run History
          </h1>
        </div>
        <Button asChild size="sm" className="rounded-full px-4">
          <Link to="/command-center">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Eksekusi Baru</span>
          </Link>
        </Button>
      </div>

      {/* Compact Pastel Summary Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-[20px] bg-pastel-lavender p-4">
          <p className="text-xs font-medium text-[#4C3861]">Total Run</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rail">{runs.length}</p>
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

      {/* Filter Bar + Clean Table */}
      <div className="space-y-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'COMPLETED', label: 'Selesai' },
              { id: 'PARTIAL_SUCCESS', label: 'Parsial' },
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
            {filtered.map((run) => (
              <TableRow key={run.id}>
                <TableCell className="whitespace-nowrap px-3">
                  <DocModeBadge mode={run.doc_mode} />
                </TableCell>
                <TableCell className="max-w-[260px] px-3">
                  <p className="truncate font-medium text-ink-primary" title={run.goal_prompt}>
                    {run.goal_prompt}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                    {dateFmt.format(new Date(run.created_at))} · {run.model_used}
                  </p>
                </TableCell>
                <TableCell className="whitespace-nowrap px-3">
                  <DataSourceBadge source={run.data_source} />
                </TableCell>
                <TableCell className="whitespace-nowrap px-3">
                  <RunStatusDot status={run.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-ink-secondary">
                  {(run.duration_ms / 1000).toFixed(1).replace('.', ',')} dtk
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
      </div>
    </div>
  );
}
