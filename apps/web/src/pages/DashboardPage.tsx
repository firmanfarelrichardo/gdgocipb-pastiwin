import {
  BYOK_PROVIDER_CATALOG,
  SYSTEM_DEFAULT_MODELS,
  WorkspaceAuthSessionResponseSchema,
  type WorkspaceSummaryRun,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Cpu,
  FileText,
  History,
  Inbox,
  Loader2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

const idrFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function formatIdr(amount: number): string {
  return `Rp ${idrFormatter.format(amount)}`;
}

function formatDuration(durationMs: number | null): string {
  if (durationMs === null || durationMs < 0) return '-';
  return `${(durationMs / 1000).toFixed(1).replace('.', ',')} dtk`;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return dateFormatter.format(date);
}

function runStatusBadgeVariant(
  status: WorkspaceSummaryRun['status'],
): 'route' | 'caution' | 'danger' | 'info' {
  if (status === 'COMPLETED') return 'route';
  if (status === 'PARTIAL_SUCCESS') return 'caution';
  if (status === 'FAILED') return 'danger';
  return 'info';
}

function runStatusLabel(status: WorkspaceSummaryRun['status']): string {
  if (status === 'COMPLETED') return 'Selesai';
  if (status === 'PARTIAL_SUCCESS') return 'Parsial';
  if (status === 'FAILED') return 'Gagal';
  return 'Berjalan';
}

function docModeLabel(mode: WorkspaceSummaryRun['doc_mode']): string {
  if (mode === 'UPLOADED_PDF') return 'PDF Unggahan';
  if (mode === 'FILLED_DOCX') return 'Auto-Fill .docx';
  return 'AI Proposal PDF';
}

export function DashboardPage() {
  const {
    workspaceId,
    workspace,
    summary,
    modelSource,
    isLoading,
    error,
    refreshWorkspace,
    setSession,
  } = useWorkspace();
  const [isJudgeLoading, setIsJudgeLoading] = useState(false);

  const handleQuickJudgeLogin = async () => {
    setIsJudgeLoading(true);
    try {
      const session = await apiFetch('/api/workspace/judge-login', {
        method: 'POST',
        workspaceId: null,
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await setSession(session.workspaceId, session.workspace);
      toast.success(`Workspace demo siap (${session.workspaceId}).`);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal membuat sesi demo juri.';
      toast.error(message);
    } finally {
      setIsJudgeLoading(false);
    }
  };

  if (!workspaceId) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[32px]">
            Executive{' '}
            <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
              Dashboard
            </span>
          </h1>
          <p className="text-sm text-ink-secondary">
            Pantau metrik kualifikasi mitra, dokumen kerja sama, antrean approval, dan kuota AI
            harian dalam satu ringkasan.
          </p>
        </div>

        <section aria-labelledby="dashboard-empty-session-heading">
          <h2 id="dashboard-empty-session-heading" className="sr-only">
            Masuk ke Sesi Workspace
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>Sesi Workspace Belum Aktif</CardTitle>
              <CardDescription>
                Masuk dengan 1 klik untuk membuat workspace demo terisolasi berisi 3 contoh mitra
                siap uji, atau masuk menggunakan akun Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2.5">
              <Button onClick={() => void handleQuickJudgeLogin()} disabled={isJudgeLoading}>
                {isJudgeLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                    <span>Menyiapkan Workspace...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Masuk sebagai Juri (1-Click)</span>
                  </>
                )}
              </Button>
              <Button asChild variant="secondary">
                <Link to="/login">Masuk dengan Akun</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    );
  }

  const counts = summary?.counts ?? {
    totalLeads: 0,
    qualifiedLeads: 0,
    readyProposals: 0,
    pendingApprovals: 0,
    contactedLeads: 0,
  };

  const aiConfig = summary?.aiConfig ?? {
    modelSource,
    byokEnabled: modelSource === 'BYOK',
    dailyCostUsedIdr: 0,
    dailyCostCapIdr: 20000,
  };

  const recentRuns = summary?.recentRuns ?? [];
  const quotaPct =
    aiConfig.dailyCostCapIdr > 0
      ? Math.min(100, Math.round((aiConfig.dailyCostUsedIdr / aiConfig.dailyCostCapIdr) * 100))
      : 0;

  const activeProviderLabel =
    workspace?.byok_enabled && workspace.byok_provider
      ? BYOK_PROVIDER_CATALOG[workspace.byok_provider].label
      : 'System AI (DeepSeek + Gemini)';

  const activeReasoningModel =
    workspace?.byok_enabled && workspace.byok_reasoning_model
      ? workspace.byok_reasoning_model
      : SYSTEM_DEFAULT_MODELS.reasoning;

  const activeFastModel =
    workspace?.byok_enabled && workspace.byok_fast_model
      ? workspace.byok_fast_model
      : SYSTEM_DEFAULT_MODELS.fast;

  const kpiItems = [
    {
      label: 'Total Mitra',
      value: counts.totalLeads,
      note: 'Tersimpan di Central CRM',
      to: '/leads',
      icon: Building2,
      valueClass: 'text-ink-primary',
    },
    {
      label: 'Lolos Kualifikasi',
      value: counts.qualifiedLeads,
      note: 'Memenuhi rubrik dinamis',
      to: '/leads',
      icon: CheckCircle2,
      valueClass: 'text-status-routeText',
    },
    {
      label: 'Dokumen Siap',
      value: counts.readyProposals,
      note: 'PDF / Auto-Fill .docx',
      to: '/documents',
      icon: FileText,
      valueClass: 'text-ink-primary',
    },
    {
      label: 'Menunggu Approval',
      value: counts.pendingApprovals,
      note: 'Terkunci di Approval Gate',
      to: '/approvals',
      icon: ShieldCheck,
      valueClass: counts.pendingApprovals > 0 ? 'text-status-cautionText' : 'text-ink-primary',
    },
    {
      label: 'Sudah Dihubungi',
      value: counts.contactedLeads,
      note: 'Terkirim ke Sandbox Inbox',
      to: '/inbox',
      icon: Inbox,
      valueClass: 'text-status-infoText',
    },
  ];

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[32px]">
            Ringkasan{' '}
            <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
              {workspace?.business_name ?? 'Workspace'}
            </span>
          </h1>
          <p className="text-sm text-ink-secondary">
            Pantau hasil pencarian mitra, dokumen siap kirim, antrean persetujuan manusia, dan
            pemakaian kuota AI harian.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void refreshWorkspace()}
            disabled={isLoading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </Button>
          <Button asChild size="sm">
            <Link to="/command-center">
              <Terminal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Buka Command Center</span>
            </Link>
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/55 p-4 text-sm text-status-dangerText"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <p className="min-w-0 break-words">{error.message}</p>
          </div>
          <Button variant="destructive" size="sm" onClick={() => void refreshWorkspace()}>
            Coba Lagi
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="dashboard-kpi-heading" className="space-y-3">
        <h2 id="dashboard-kpi-heading" className="sr-only">
          Ringkasan Metrik Utama
        </h2>

        {isLoading && !summary ? (
          <div
            className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5"
            role="status"
            aria-label="Memuat kartu KPI"
          >
            {Array.from({ length: 5 }).map((_, idx) => (
              <Card key={idx}>
                <CardContent className="space-y-2.5 pt-5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-14" />
                  <Skeleton className="h-3 w-28" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
            className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5"
          >
            {kpiItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className="group min-w-0 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 shadow-surface-1 transition-all duration-200 hover:-translate-y-[1px] hover:border-primary/30 hover:shadow-surface-2 focus-visible:outline-none sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-ink-muted">
                      {item.label}
                    </span>
                    <Icon
                      className="h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-primary"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <p
                    className={`mt-2.5 font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-[28px] ${item.valueClass}`}
                  >
                    {item.value}
                  </p>
                  <p className="mt-1 truncate text-[11.5px] text-ink-muted">{item.note}</p>
                </Link>
              );
            })}
          </motion.div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="dashboard-runs-heading"
          className="min-w-0 lg:col-span-8"
        >
          <h2 id="dashboard-runs-heading" className="sr-only">
            Riwayat Eksekusi Agen Terakhir
          </h2>
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1 space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <History className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <span>5 Eksekusi Agen Terakhir</span>
                </CardTitle>
                <CardDescription>
                  Klik detail untuk melihat Dynamic Qualification Rubric dan Replay Trace tanpa
                  memanggil LLM.
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="w-fit shrink-0">
                <Link to="/runs">Lihat Semua</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {isLoading && !summary ? (
                <div className="space-y-3" role="status" aria-label="Memuat daftar eksekusi">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : recentRuns.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[rgba(55,53,47,0.14)] bg-surface-subtle px-4 py-10 text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-primary">
                    <Terminal className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-ink-primary">
                    Belum ada riwayat eksekusi agen pada workspace ini.
                  </p>
                  <p className="mt-1 max-w-md text-xs text-ink-muted">
                    Mulai dari Command Center menggunakan 3 preset demo siap pakai atau ketik target
                    mitra B2B Anda sendiri.
                  </p>
                  <Button asChild size="sm" className="mt-4">
                    <Link to="/command-center">Jalankan Agen Pertama</Link>
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-3">Target Prompt</TableHead>
                      <TableHead className="px-2.5">Mode</TableHead>
                      <TableHead className="px-2.5">Status</TableHead>
                      <TableHead className="px-2.5 text-right">Durasi</TableHead>
                      <TableHead className="px-2.5 text-right">Biaya</TableHead>
                      <TableHead className="px-3 text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentRuns.map((run) => (
                      <TableRow key={run.id}>
                        <TableCell className="max-w-[180px] px-3 xl:max-w-[210px]">
                          <p className="truncate font-medium text-ink-primary" title={run.goal_prompt}>
                            {run.goal_prompt}
                          </p>
                          <p
                            className="mt-0.5 truncate font-mono text-[11px] text-ink-muted"
                            title={`${formatTimestamp(run.created_at)} · ${run.model_used}`}
                          >
                            {formatTimestamp(run.created_at)} · {run.model_used}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2.5">
                          <Badge variant={run.doc_mode === 'AI_PDF' ? 'info' : 'plain'}>
                            {docModeLabel(run.doc_mode)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2.5">
                          <Badge variant={runStatusBadgeVariant(run.status)}>
                            {runStatusLabel(run.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2.5 text-right font-mono text-xs tabular-nums text-ink-secondary">
                          {formatDuration(run.duration_ms)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-2.5 text-right font-mono text-xs tabular-nums text-ink-primary">
                          {formatIdr(run.estimated_cost_idr)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 text-right">
                          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                            <Link to={`/runs/${run.id}`}>Trace</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>

        <aside className="min-w-0 space-y-4 lg:col-span-4">
          <h2 className="sr-only">Sumber AI dan Aksi Cepat</h2>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sumber AI &amp; Kuota</span>
                </CardTitle>
                <Badge variant={aiConfig.byokEnabled ? 'info' : 'plain'} className="font-mono">
                  {aiConfig.byokEnabled ? 'BYOK' : 'System AI'}
                </Badge>
              </div>
              <CardDescription>{activeProviderLabel}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-3.5 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-ink-muted">Pemakaian System AI hari ini</span>
                  <span className="whitespace-nowrap font-mono font-medium tabular-nums text-ink-primary">
                    {formatIdr(aiConfig.dailyCostUsedIdr)} / {formatIdr(aiConfig.dailyCostCapIdr)}
                  </span>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-brand-highlight"
                  role="progressbar"
                  aria-valuenow={quotaPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Persentase pemakaian kuota harian System AI"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
                <p className="text-[11.5px] leading-relaxed text-ink-muted">
                  {aiConfig.byokEnabled
                    ? 'Sesi BYOK aktif: bebas batas kuota harian System AI.'
                    : 'Batas aman System AI per hari (WIB). Aktifkan BYOK kapan saja untuk kunci API pribadi.'}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-2 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(55,53,47,0.08)] px-3 py-2">
                  <dt className="text-ink-muted">Reasoning</dt>
                  <dd className="truncate font-mono text-ink-primary">{activeReasoningModel}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(55,53,47,0.08)] px-3 py-2">
                  <dt className="text-ink-muted">Fast Worker</dt>
                  <dd className="truncate font-mono text-ink-primary">{activeFastModel}</dd>
                </div>
              </dl>

              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link to="/settings">
                  <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Atur BYOK &amp; Profil Bisnis</span>
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aksi Cepat</CardTitle>
              <CardDescription>Lanjutkan alur kerja B2B dari sini.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link
                to="/command-center"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-ink-primary transition-colors hover:border-primary/30 hover:bg-brand-tint/60 hover:text-primary-hover"
              >
                <span className="truncate">Cari &amp; Audit Mitra Baru</span>
                <Terminal className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                to="/approvals"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-ink-primary transition-colors hover:border-primary/30 hover:bg-brand-tint/60 hover:text-primary-hover"
              >
                <span className="truncate">Tinjau Batch Approval Gate</span>
                <Badge
                  variant={counts.pendingApprovals > 0 ? 'caution' : 'plain'}
                  className="font-mono tabular-nums"
                >
                  {counts.pendingApprovals}
                </Badge>
              </Link>
              <Link
                to="/leads"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-ink-primary transition-colors hover:border-primary/30 hover:bg-brand-tint/60 hover:text-primary-hover"
              >
                <span className="truncate">Buka Central CRM &amp; Ekspor</span>
                <Building2 className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
