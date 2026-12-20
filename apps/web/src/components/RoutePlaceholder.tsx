import { HealthResponseSchema, type HealthResponse } from '@temuinrekan/shared';
import { Activity, AlertCircle, CheckCircle2, Menu, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiBaseUrl } from '@/lib/api';

export interface RouteNavItem {
  path: string;
  samplePath?: string;
  label: string;
  module: string;
  owner: string;
  taskId: string;
}

export const ALL_ROUTES: RouteNavItem[] = [
  { path: '/', label: 'Landing Page', module: 'Publik & Akses', owner: 'Dev 1', taskId: 'D1-08' },
  { path: '/login', label: 'Login & Register', module: 'Publik & Akses', owner: 'Dev 1', taskId: 'D1-06' },
  { path: '/onboarding', label: 'Business Onboarding', module: 'Publik & Akses', owner: 'Dev 1', taskId: 'D1-06' },
  { path: '/dashboard', label: 'Executive Dashboard', module: 'Operasional Inti', owner: 'Dev 1', taskId: 'D1-07' },
  { path: '/command-center', label: 'Command Center', module: 'Operasional Inti', owner: 'Dev 2', taskId: 'D2-09' },
  { path: '/runs', label: 'Agent Run History', module: 'Operasional Inti', owner: 'Dev 2', taskId: 'D2-10' },
  {
    path: '/runs/:id',
    samplePath: '/runs/demo-run-01',
    label: 'Run Trace & Replay',
    module: 'Operasional Inti',
    owner: 'Dev 2',
    taskId: 'D2-10',
  },
  { path: '/leads', label: 'Central CRM Directory', module: 'CRM & Mitra', owner: 'Dev 2', taskId: 'D2-06' },
  {
    path: '/leads/:id',
    samplePath: '/leads/demo-lead-01',
    label: 'Partner Detail & Audit',
    module: 'CRM & Mitra',
    owner: 'Dev 2',
    taskId: 'D2-06',
  },
  { path: '/documents', label: 'Documents Library', module: 'Dokumen B2B', owner: 'Dev 3', taskId: 'D3-06' },
  {
    path: '/documents/:id',
    samplePath: '/documents/demo-doc-01',
    label: 'Document Previewer',
    module: 'Dokumen B2B',
    owner: 'Dev 3',
    taskId: 'D3-06',
  },
  { path: '/approvals', label: 'Batch Approval Gate', module: 'Persetujuan & Kirim', owner: 'Dev 3', taskId: 'D3-08' },
  { path: '/inbox', label: 'Sandbox Inbox', module: 'Persetujuan & Kirim', owner: 'Dev 3', taskId: 'D3-09' },
  { path: '/settings', label: 'Workspace & BYOK', module: 'Konfigurasi', owner: 'Dev 1', taskId: 'D1-06' },
];

const PUBLIC_ROUTES = new Set(['/', '/login', '/onboarding']);

type HealthState =
  | { status: 'loading' }
  | { status: 'ok'; data: HealthResponse }
  | { status: 'error'; message: string };

interface RoutePlaceholderProps {
  title: string;
  accentWord: string;
  routePattern: string;
  moduleName: string;
  owner: string;
  taskId: string;
  summary: string;
}

const DETAIL_SHORTCUTS: Record<string, { to: string; label: string }> = {
  '/runs': { to: '/runs/demo-run-01', label: 'Buka Contoh /runs/:id' },
  '/leads': { to: '/leads/demo-lead-01', label: 'Buka Contoh /leads/:id' },
  '/documents': { to: '/documents/demo-doc-01', label: 'Buka Contoh /documents/:id' },
};

export function RoutePlaceholder({
  title,
  accentWord,
  routePattern,
  moduleName,
  owner,
  taskId,
  summary,
}: RoutePlaceholderProps) {
  const location = useLocation();
  const params = useParams();
  const [health, setHealth] = useState<HealthState>({ status: 'loading' });
  const apiBaseUrl = getApiBaseUrl();
  const isPublicRoute = PUBLIC_ROUTES.has(routePattern);
  const detailShortcut = DETAIL_SHORTCUTS[routePattern];

  const checkHealth = useCallback(
    async (notify = false) => {
      setHealth({ status: 'loading' });
      try {
        const response = await fetch(`${apiBaseUrl}/health`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const json: unknown = await response.json();
        const parsed = HealthResponseSchema.safeParse(json);
        if (!parsed.success) {
          throw new Error('Format respons /health tidak sesuai kontrak.');
        }
        setHealth({ status: 'ok', data: parsed.data });
        if (notify) {
          toast.success('Backend API terhubung (200 OK).');
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal menghubungi server API lokal.';
        setHealth({ status: 'error', message });
        if (notify) {
          toast.error(`Koneksi API gagal: ${message}`);
        }
      }
    },
    [apiBaseUrl],
  );

  useEffect(() => {
    void checkHealth(false);
  }, [checkHealth]);

  const isRouteActive = (item: RouteNavItem) => {
    const target = item.samplePath ?? item.path;
    if (item.path === '/') {
      return location.pathname === '/';
    }
    if (item.path.includes(':id')) {
      const prefix = item.path.split('/:id')[0] ?? item.path;
      return location.pathname.startsWith(`${prefix}/`);
    }
    return location.pathname === target;
  };

  const contentBody = (
    <div className="min-w-0 space-y-6">
      <motion.section
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
        className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-7"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{moduleName}</Badge>
          <Badge variant="plain" className="font-mono text-[11px]">
            {routePattern}
          </Badge>
          <Badge variant="outline" className="font-mono text-[11px]">
            {owner} / {taskId}
          </Badge>
        </div>

        <h1 className="mt-4 font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] text-ink-primary sm:text-[34px]">
          {title}{' '}
          <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
            {accentWord}
          </span>
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">{summary}</p>

        {params.id ? (
          <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-[10px] border border-[rgba(55,53,47,0.08)] bg-surface-subtle px-3 py-1.5 text-xs text-ink-secondary">
            <span>Parameter URL aktif:</span>
            <code className="truncate font-mono font-medium text-ink-primary">id = {params.id}</code>
          </div>
        ) : null}

        <Separator className="my-5" />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-ink-muted">
            Status: Placeholder halaman. Implementasi penuh dikerjakan pada branch{' '}
            <code className="font-mono text-ink-secondary">{taskId}</code>.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {detailShortcut ? (
              <Button asChild variant="secondary" size="sm">
                <Link to={detailShortcut.to}>{detailShortcut.label}</Link>
              </Button>
            ) : null}
            {isPublicRoute ? (
              <Button asChild size="sm">
                <Link to="/dashboard">Masuk ke Workspace Shell</Link>
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void checkHealth(true)}
                disabled={health.status === 'loading'}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${health.status === 'loading' ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Cek API</span>
              </Button>
            )}
          </div>
        </div>
      </motion.section>

      <section aria-labelledby="bootstrap-diagnostics-heading" className="space-y-3">
        <h2
          id="bootstrap-diagnostics-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-ink-primary"
        >
          Diagnostik Workspace & API
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  <span>Status Backend API</span>
                </CardTitle>
                {health.status === 'ok' ? (
                  <Badge variant="route">200 OK</Badge>
                ) : health.status === 'error' ? (
                  <Badge variant="danger">Offline</Badge>
                ) : (
                  <Badge variant="info">Memeriksa</Badge>
                )}
              </div>
              <CardDescription>
                Verifikasi langsung ke endpoint{' '}
                <code className="font-mono">{apiBaseUrl}/health</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {health.status === 'loading' ? (
                <div className="space-y-2" role="status" aria-label="Memuat status API">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : health.status === 'ok' ? (
                <div className="space-y-2 rounded-xl border border-status-routeBorder bg-status-routeBg/45 p-3.5 text-xs text-status-routeText">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Layanan Express aktif dan CORS terverifikasi.</span>
                  </div>
                  <dl className="grid grid-cols-1 gap-1 pt-1 font-mono text-[11.5px] tabular-nums sm:grid-cols-2">
                    <div>
                      <dt className="text-ink-muted">service</dt>
                      <dd className="truncate font-medium text-ink-primary">{health.data.service}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">timestamp</dt>
                      <dd className="truncate font-medium text-ink-primary">
                        {health.data.timestamp}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div
                  role="alert"
                  className="space-y-3 rounded-xl border border-status-dangerBorder bg-status-dangerBg/50 p-3.5 text-xs text-status-dangerText"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <p className="min-w-0 break-words">
                      Server API belum merespons ({health.message}). Pastikan{' '}
                      <code className="font-mono">npm run dev</code> berjalan di port 4000.
                    </p>
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => void checkHealth(true)}>
                    Coba Hubungkan Ulang
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fondasi Design System Aktif</CardTitle>
              <CardDescription>
                Token Single Light Theme dari <code className="font-mono">docs/Design.md</code> v1.1.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="min-w-0 rounded-xl border border-[rgba(55,53,47,0.08)] bg-background p-2.5">
                  <div className="h-5 w-full rounded-[6px] border border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]" />
                  <p className="mt-2 truncate font-mono text-[11px] text-ink-primary">#F5F9F4</p>
                  <p className="truncate text-[11px] text-ink-muted">Canvas</p>
                </div>
                <div className="min-w-0 rounded-xl border border-[rgba(55,53,47,0.08)] bg-background p-2.5">
                  <div className="h-5 w-full rounded-[6px] bg-[#2E7D5B]" />
                  <p className="mt-2 truncate font-mono text-[11px] text-ink-primary">#2E7D5B</p>
                  <p className="truncate text-[11px] text-ink-muted">Primary</p>
                </div>
                <div className="min-w-0 rounded-xl border border-[rgba(55,53,47,0.08)] bg-background p-2.5">
                  <div className="h-5 w-full rounded-[6px] bg-[#37352F]" />
                  <p className="mt-2 truncate font-mono text-[11px] text-ink-primary">#37352F</p>
                  <p className="truncate text-[11px] text-ink-muted">Ink</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                AppLayout (Sidebar 4 grup + TopBar frosted glass), client{' '}
                <code className="font-mono">api.ts</code>, dan hook{' '}
                <code className="font-mono">useWorkspace</code> sudah aktif untuk seluruh tim.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );

  if (!isPublicRoute) {
    return contentBody;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] w-full max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Buka daftar 14 route"
                >
                  <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Peta 14 Route TemuinRekan</SheetTitle>
                  <SheetDescription>
                    Navigasi halaman publik & workspace shell (D1-02).
                  </SheetDescription>
                </SheetHeader>
                <nav aria-label="Daftar 14 route mobile" className="mt-2 flex flex-col gap-1">
                  {ALL_ROUTES.map((item) => {
                    const active = isRouteActive(item);
                    return (
                      <SheetClose asChild key={item.path}>
                        <Link
                          to={item.samplePath ?? item.path}
                          className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-sm transition-colors ${
                            active
                              ? 'bg-brand-tint font-medium text-primary-hover'
                              : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                            {item.taskId}
                          </span>
                        </Link>
                      </SheetClose>
                    );
                  })}
                </nav>
              </SheetContent>
            </Sheet>

            <Link
              to="/"
              className="flex min-w-0 items-center gap-2 rounded-[8px] py-1 text-ink-primary focus-visible:outline-none"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-primary font-serif text-sm font-semibold text-white shadow-surface-1">
                TR
              </span>
              <span className="truncate font-serif text-lg font-medium tracking-[-0.02em]">
                TemuinRekan
              </span>
            </Link>
            <Badge variant="plain" className="hidden font-mono text-[11px] sm:inline-flex">
              Mode Publik
            </Badge>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link to="/login">Masuk</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/dashboard">Buka Workspace</Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="hidden min-w-0 lg:col-span-3 lg:block">
          <nav
            aria-label="Daftar 14 route desktop"
            className="sticky top-[84px] rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3 shadow-surface-1"
          >
            <p className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              14 Route Terdaftar
            </p>
            <ul className="space-y-0.5">
              {ALL_ROUTES.map((item) => {
                const active = isRouteActive(item);
                return (
                  <li key={item.path}>
                    <Link
                      to={item.samplePath ?? item.path}
                      className={`flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-[13.5px] transition-colors ${
                        active
                          ? 'bg-brand-tint font-medium text-primary-hover'
                          : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                        {item.taskId}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <main className="min-w-0 lg:col-span-9">{contentBody}</main>
      </div>

      <footer className="border-t border-[rgba(55,53,47,0.08)] bg-white/70">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>TemuinRekan | Sistem Operasi Multi-Agen B2B</span>
          <span className="font-mono tabular-nums">Single Light Theme | AppLayout Ready</span>
        </div>
      </footer>
    </div>
  );
}
