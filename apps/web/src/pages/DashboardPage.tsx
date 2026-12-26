import {
  BYOK_PROVIDER_CATALOG,
  SYSTEM_DEFAULT_MODELS,
  WorkspaceAuthSessionResponseSchema,
  type WorkspaceSummaryRun,
} from '@temuinrekan/shared';
import {
  AlertCircle,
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
import { BRAND_VISUAL_ASSETS, FeatureIcon } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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

function runStatusMeta(status: WorkspaceSummaryRun['status']): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  if (status === 'COMPLETED') {
    return { label: 'Selesai', dotClass: 'bg-status-routeText', textClass: 'text-status-routeText' };
  }
  if (status === 'PARTIAL_SUCCESS') {
    return { label: 'Parsial', dotClass: 'bg-status-cautionText', textClass: 'text-status-cautionText' };
  }
  if (status === 'FAILED') {
    return { label: 'Gagal', dotClass: 'bg-status-dangerText', textClass: 'text-status-dangerText' };
  }
  return { label: 'Berjalan', dotClass: 'bg-status-infoText', textClass: 'text-status-infoText' };
}

function docModeChip(mode: WorkspaceSummaryRun['doc_mode']): {
  label: string;
  variant: 'pastelSky' | 'pastelLavender' | 'pastelButter';
} {
  if (mode === 'UPLOADED_PDF') return { label: 'PDF Unggahan', variant: 'pastelSky' };
  if (mode === 'FILLED_DOCX') return { label: 'Auto-Fill .docx', variant: 'pastelLavender' };
  return { label: 'AI Proposal PDF', variant: 'pastelButter' };
}

interface PipelineStage {
  id: string;
  label: string;
  count: number;
  fill: string;
  stroke: string;
  to: string;
}

function PipelineOverviewChart({ stages }: { stages: PipelineStage[] }) {
  const maxCount = Math.max(1, ...stages.map((s) => s.count));
  const chartHeight = 128;
  const baselineY = 114;
  const slotWidth = 120;
  const startX = 46;

  const points = stages.map((stage, idx) => {
    const ratio = stage.count > 0 ? Math.max(0.16, stage.count / maxCount) : 0.08;
    const barH = Math.round(ratio * 76);
    const x = startX + idx * slotWidth;
    const y = baselineY - barH;
    return { ...stage, x, y, barH };
  });

  const curvePath = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    if (!prev) return acc;
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const first = points[0];
  const last = points[points.length - 1];
  const areaPath =
    first && last ? `${curvePath} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z` : '';

  return (
    <div className="space-y-4">
      <div className="w-full overflow-x-auto">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 572 ${chartHeight}`}
          width="572"
          height={chartHeight}
          role="img"
          aria-label="Visualisasi alur pipeline B2B dari pencarian mitra hingga pengiriman Sandbox Inbox"
          className="h-auto w-full min-w-[440px]"
        >
          <defs>
            <linearGradient id="pipelineSageArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2E7D5B" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#2E7D5B" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          <line x1="20" y1="38" x2="552" y2="38" stroke="#37352F" strokeOpacity="0.06" strokeDasharray="3 4" />
          <line x1="20" y1="76" x2="552" y2="76" stroke="#37352F" strokeOpacity="0.06" strokeDasharray="3 4" />
          <line x1="20" y1={baselineY} x2="552" y2={baselineY} stroke="#37352F" strokeOpacity="0.1" />

          {/* Smooth area and curve connecting real counts */}
          {areaPath ? <path d={areaPath} fill="url(#pipelineSageArea)" /> : null}
          {curvePath ? (
            <path
              d={curvePath}
              fill="none"
              stroke="#2E7D5B"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          ) : null}

          {/* Proportional pastel stage columns & verified nodes */}
          {points.map((pt) => (
            <g key={pt.id}>
              <rect
                x={pt.x - 16}
                y={pt.y}
                width="32"
                height={pt.barH}
                rx="10"
                fill={pt.fill}
                stroke={pt.stroke}
                strokeWidth="1.25"
              />
              <circle cx={pt.x} cy={pt.y} r="4.5" fill="#FFFFFF" stroke="#2E7D5B" strokeWidth="2.2" />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                fill="#162A22"
                fontFamily="'JetBrains Mono', monospace"
                fontSize="11.5"
                fontWeight="600"
              >
                {pt.count}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stages.map((stage) => (
          <Link
            key={stage.id}
            to={stage.to}
            className="min-w-0 rounded-xl border border-[rgba(55,53,47,0.07)] bg-panel-muted/75 px-3 py-2 transition-colors hover:border-primary/30 hover:bg-brand-tint/40"
          >
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: stage.stroke }}
                aria-hidden="true"
              />
              <span className="truncate text-[11px] font-medium text-ink-muted">{stage.label}</span>
            </span>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink-primary">
              {stage.count}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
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
        <div>
          <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[34px]">
            Executive{' '}
            <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
              Dashboard
            </span>
          </h1>
        </div>

        <section aria-labelledby="dashboard-empty-session-heading">
          <h2 id="dashboard-empty-session-heading" className="sr-only">
            Masuk ke Sesi Workspace
          </h2>
          <Card>
            <CardContent className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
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
                  <h3 className="text-base font-semibold text-ink-primary">
                    Mulai Sesi Workspace
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    Masuk 1 klik dengan data demo siap uji atau pakai akun Anda.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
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
                </div>
              </div>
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

  const qualificationRate =
    counts.totalLeads > 0 ? Math.round((counts.qualifiedLeads / counts.totalLeads) * 100) : null;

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

  const pastelKpis = [
    {
      label: 'Total Mitra CRM',
      value: counts.totalLeads,
      to: '/leads',
      bgClass: 'bg-pastel-lavender',
      labelClass: 'text-[#4C3861]',
      ctaLabel: 'Cek',
    },
    {
      label: 'Lolos Kualifikasi',
      value: counts.qualifiedLeads,
      to: '/leads',
      bgClass: 'bg-pastel-sage',
      labelClass: 'text-[#1E4B35]',
      ctaLabel: 'Cek',
    },
    {
      label: 'Dokumen Siap',
      value: counts.readyProposals,
      to: '/documents',
      bgClass: 'bg-pastel-sky',
      labelClass: 'text-[#1E4A66]',
      ctaLabel: 'Cek',
    },
    {
      label: 'Menunggu Approval',
      value: counts.pendingApprovals,
      to: '/approvals',
      bgClass: 'bg-pastel-butter',
      labelClass: 'text-[#61480E]',
      ctaLabel: 'Tinjau',
    },
  ];

  const pipelineStages: PipelineStage[] = [
    {
      id: 'leads',
      label: 'Mitra CRM',
      count: counts.totalLeads,
      fill: '#ECE3F3',
      stroke: '#8B6FA6',
      to: '/leads',
    },
    {
      id: 'qualified',
      label: 'Lolos Rubrik',
      count: counts.qualifiedLeads,
      fill: '#E3F1E8',
      stroke: '#2E7D5B',
      to: '/leads',
    },
    {
      id: 'docs',
      label: 'Dokumen Siap',
      count: counts.readyProposals,
      fill: '#DFECF5',
      stroke: '#2D6F95',
      to: '/documents',
    },
    {
      id: 'pending',
      label: 'Approval Gate',
      count: counts.pendingApprovals,
      fill: '#FBF0C4',
      stroke: '#B5891C',
      to: '/approvals',
    },
    {
      id: 'contacted',
      label: 'Terkirim',
      count: counts.contactedLeads,
      fill: '#CFE4D8',
      stroke: '#1C6B3A',
      to: '/inbox',
    },
  ];

  const greetingName = workspace?.owner_name?.trim() || workspace?.business_name || 'Pengguna';

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Main white workspace column (matches reference main dashboard area) */}
      <div className="min-w-0 space-y-6 xl:col-span-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-0.5">
            <h1 className="truncate font-serif text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-ink-primary sm:text-[32px]">
              Halo, {greetingName}
            </h1>
            <p className="truncate text-sm text-ink-muted">
              {workspace?.business_name ?? 'Workspace Aktif'} ·{' '}
              {workspace?.business_type ?? 'Operasional B2B Multi-Agen'}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-full"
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
            <Button asChild size="sm" className="rounded-full px-4">
              <Link to="/command-center">
                <Terminal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Jalankan Agen</span>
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

        {/* Pastel KPI Metric Strip with crisp white pill CTAs (reference signature) */}
        <section aria-labelledby="dashboard-kpi-heading">
          <h2 id="dashboard-kpi-heading" className="sr-only">
            Ringkasan Metrik Utama
          </h2>
          {isLoading && !summary ? (
            <div
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
              role="status"
              aria-label="Memuat kartu KPI"
            >
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="rounded-[20px] bg-panel-muted p-4">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="mt-4 h-8 w-14" />
                </div>
              ))}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
            >
              {pastelKpis.map((item) => (
                <div
                  key={item.label}
                  className={`flex min-w-0 flex-col justify-between gap-3 rounded-[20px] p-4 transition-transform duration-200 hover:-translate-y-[1px] ${item.bgClass}`}
                >
                  <p className={`truncate text-xs font-medium ${item.labelClass}`}>{item.label}</p>
                  <div className="flex items-end justify-between gap-2">
                    <span className="font-mono text-[28px] font-semibold leading-none tabular-nums tracking-tight text-rail">
                      {item.value}
                    </span>
                    <Link
                      to={item.to}
                      className="inline-flex min-h-[32px] shrink-0 items-center justify-center rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-rail shadow-surface-1 transition-colors hover:bg-rail hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail/40"
                    >
                      {item.ctaLabel}
                    </Link>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </section>

        {/* Center Pipeline Overview Block (real-time lightweight SVG flow, 0 fake data) */}
        <section
          aria-labelledby="dashboard-pipeline-heading"
          className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FeatureIcon name="feature-dynamic-rubric" size={20} />
              <h2
                id="dashboard-pipeline-heading"
                className="text-base font-semibold tracking-[-0.01em] text-ink-primary"
              >
                Pipeline B2B
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {qualificationRate !== null ? (
                <Badge variant="pastelSage" className="font-mono tabular-nums">
                  Lolos {qualificationRate}%
                </Badge>
              ) : null}
              <Badge variant="pastelSky" className="font-mono tabular-nums">
                {counts.contactedLeads} Terkirim
              </Badge>
            </div>
          </div>

          <div className="mt-4">
            <PipelineOverviewChart stages={pipelineStages} />
          </div>
        </section>

        {/* Bottom Clean Runs Table (matches reference bottom activity table) */}
        <section
          aria-labelledby="dashboard-runs-heading"
          className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FeatureIcon name="feature-live-trace" size={20} />
              <h2
                id="dashboard-runs-heading"
                className="text-base font-semibold tracking-[-0.01em] text-ink-primary"
              >
                Eksekusi Terakhir
              </h2>
            </div>
            <Button asChild variant="ghost" size="sm" className="rounded-full">
              <Link to="/runs">Semua</Link>
            </Button>
          </div>

          {isLoading && !summary ? (
            <div className="space-y-3" role="status" aria-label="Memuat daftar eksekusi">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : recentRuns.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(55,53,47,0.12)] bg-white px-4 py-8 text-center">
              <img
                src={BRAND_VISUAL_ASSETS.emptyStateWorkspace.src}
                width={BRAND_VISUAL_ASSETS.emptyStateWorkspace.width}
                height={BRAND_VISUAL_ASSETS.emptyStateWorkspace.height}
                alt={BRAND_VISUAL_ASSETS.emptyStateWorkspace.alt}
                decoding="async"
                className="h-auto w-40 rounded-lg"
              />
              <p className="mt-3 text-sm font-medium text-ink-primary">
                Belum ada riwayat eksekusi agen pada workspace ini.
              </p>
              <p className="mt-1 max-w-md text-xs text-ink-muted">
                Mulai dari Command Center memakai 3 preset demo siap pakai atau ketik target mitra
                B2B Anda.
              </p>
              <Button asChild size="sm" className="mt-4 rounded-full px-4">
                <Link to="/command-center">Jalankan Agen Pertama</Link>
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-3">Mode Dokumen</TableHead>
                  <TableHead className="px-3">Target Prompt</TableHead>
                  <TableHead className="px-2.5">Status</TableHead>
                  <TableHead className="px-2.5 text-right">Durasi</TableHead>
                  <TableHead className="px-2.5 text-right">Biaya</TableHead>
                  <TableHead className="px-3 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRuns.map((run) => {
                  const chip = docModeChip(run.doc_mode);
                  const status = runStatusMeta(run.status);
                  return (
                    <TableRow key={run.id}>
                      <TableCell className="whitespace-nowrap px-3">
                        <Badge variant={chip.variant}>{chip.label}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] px-3">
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
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${status.textClass}`}>
                          <span className={`h-2 w-2 rounded-full ${status.dotClass}`} aria-hidden="true" />
                          <span>{status.label}</span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-2.5 text-right font-mono text-xs tabular-nums text-ink-secondary">
                        {formatDuration(run.duration_ms)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-2.5 text-right font-mono text-xs tabular-nums text-ink-primary">
                        {formatIdr(run.estimated_cost_idr)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 text-right">
                        <Button asChild variant="ghost" size="sm" className="h-8 rounded-full px-3 text-xs">
                          <Link to={`/runs/${run.id}`}>Trace</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </section>
      </div>

      {/* Right Context Rail Panel (matches reference soft right side panel) */}
      <aside className="min-w-0 xl:col-span-4">
        <h2 className="sr-only">Profil Workspace, Sumber AI, dan Aksi Cepat</h2>
        <div className="space-y-5 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 sm:p-6 xl:sticky xl:top-[84px]">
          {/* Business profile header + 3 pastel circular action pills */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(55,53,47,0.08)] bg-white shadow-surface-1">
              <FeatureIcon name="feature-central-crm" size={30} />
            </div>
            <h3 className="mt-3 max-w-full truncate text-base font-semibold text-ink-primary">
              {workspace?.business_name ?? 'Workspace Demo'}
            </h3>
            <p className="mt-0.5 max-w-full truncate text-xs text-ink-muted">
              {workspace?.business_type ?? 'Bisnis B2B'} · {workspace?.owner_name ?? 'PIC'}
            </p>

            <div className="mt-4 flex items-center justify-center gap-2.5">
              <Link
                to="/command-center"
                title="Buka Command Center"
                aria-label="Buka Command Center"
                className="inline-flex h-10 w-12 items-center justify-center rounded-full bg-pastel-butter text-[#5C430B] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Terminal className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </Link>
              <Link
                to="/approvals"
                title="Buka Batch Approval Gate"
                aria-label={`Buka Batch Approval Gate (${counts.pendingApprovals} menunggu)`}
                className="relative inline-flex h-10 w-12 items-center justify-center rounded-full bg-pastel-lavender text-[#3F2A56] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ShieldCheck className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                {counts.pendingApprovals > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rail px-1 font-mono text-[10px] font-semibold text-white">
                    {counts.pendingApprovals}
                  </span>
                ) : null}
              </Link>
              <Link
                to="/inbox"
                title="Buka Sandbox Inbox"
                aria-label="Buka Sandbox Inbox"
                className="inline-flex h-10 w-12 items-center justify-center rounded-full bg-pastel-sky text-[#17415A] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Inbox className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <Separator />

          {/* Quick control links */}
          <div className="space-y-2.5">
            <Link
              to="/approvals"
              className="flex items-center gap-3 rounded-2xl border border-[rgba(55,53,47,0.06)] bg-white p-3 transition-colors hover:border-primary/30"
            >
              <FeatureIcon name="feature-approval-gate" framed size={20} frameTone="caution" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  Approval Gate
                </p>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {counts.pendingApprovals} menunggu
                </p>
              </div>
            </Link>

            <Link
              to="/inbox"
              className="flex items-center gap-3 rounded-2xl border border-[rgba(55,53,47,0.06)] bg-white p-3 transition-colors hover:border-primary/30"
            >
              <FeatureIcon name="feature-sandbox-inbox" framed size={20} frameTone="info" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  Sandbox Inbox
                </p>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {counts.contactedLeads} terkirim
                </p>
              </div>
            </Link>

            <Link
              to="/leads"
              className="flex items-center gap-3 rounded-2xl border border-[rgba(55,53,47,0.06)] bg-white p-3 transition-colors hover:border-primary/30"
            >
              <FeatureIcon name="feature-google-places" framed size={20} frameTone="sage" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  Central CRM
                </p>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {counts.totalLeads} mitra
                </p>
              </div>
            </Link>
          </div>

          <Separator />

          {/* AI Engine & Daily Quota Card */}
          <div className="space-y-3 rounded-2xl border border-[rgba(55,53,47,0.07)] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <FeatureIcon name="feature-byok-vault" size={18} />
                <span>{aiConfig.byokEnabled ? activeProviderLabel : 'Kuota System AI'}</span>
              </span>
              <span className="truncate font-mono text-[11px] tabular-nums text-primary-hover">
                {formatIdr(aiConfig.dailyCostUsedIdr)} / {formatIdr(aiConfig.dailyCostCapIdr)}
              </span>
            </div>

            <div
              className="h-2 w-full overflow-hidden rounded-full bg-pastel-sage"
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

            <dl className="grid grid-cols-1 gap-1.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-panel-muted px-2.5 py-1.5">
                <dt className="text-ink-muted">Reasoning</dt>
                <dd className="truncate font-mono text-ink-primary">{activeReasoningModel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-panel-muted px-2.5 py-1.5">
                <dt className="text-ink-muted">Fast</dt>
                <dd className="truncate font-mono text-ink-primary">{activeFastModel}</dd>
              </div>
            </dl>

            <Button asChild variant="secondary" size="sm" className="w-full rounded-full">
              <Link to="/settings">
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Pengaturan BYOK</span>
              </Link>
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
