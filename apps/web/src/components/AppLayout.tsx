import {
  Building2,
  Cpu,
  FileText,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useWorkspace } from '@/hooks/useWorkspace';
import { cn } from '@/lib/utils';
import { useDemoData } from '@/mocks/demoStore';

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'temuinrekan.sidebar.collapsed';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  matchPrefix?: string;
  showPendingBadge?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/command-center', label: 'Command Center', icon: Terminal },
      { to: '/runs', label: 'Agent Run History', icon: History, matchPrefix: '/runs' },
    ],
  },
  {
    label: 'CRM & Dokumen',
    items: [
      { to: '/leads', label: 'Central CRM', icon: Building2, matchPrefix: '/leads' },
      { to: '/documents', label: 'Documents Library', icon: FileText, matchPrefix: '/documents' },
    ],
  },
  {
    label: 'Outreach & Kontrol',
    items: [
      {
        to: '/approvals',
        label: 'Batch Approval Gate',
        icon: ShieldCheck,
        showPendingBadge: true,
      },
      { to: '/inbox', label: 'Sandbox Inbox', icon: Inbox },
    ],
  },
  {
    label: 'Konfigurasi',
    items: [{ to: '/settings', label: 'Workspace & BYOK', icon: SlidersHorizontal }],
  },
];

const MOBILE_PRIMARY_TABS: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/command-center', label: 'Agen', icon: Terminal },
  { to: '/leads', label: 'CRM', icon: Building2, matchPrefix: '/leads' },
  { to: '/approvals', label: 'Approval', icon: ShieldCheck, showPendingBadge: true },
];

const MOBILE_MORE_ITEMS: NavItem[] = [
  { to: '/runs', label: 'Run History', icon: History, matchPrefix: '/runs' },
  { to: '/documents', label: 'Dokumen', icon: FileText, matchPrefix: '/documents' },
  { to: '/inbox', label: 'Sandbox Inbox', icon: Inbox },
  { to: '/settings', label: 'BYOK & Setup', icon: SlidersHorizontal },
];

interface PageMeta {
  group: string;
  title: string;
}

function getPageMeta(pathname: string): PageMeta {
  if (pathname === '/dashboard') return { group: 'Workspace', title: 'Executive Dashboard' };
  if (pathname === '/command-center') return { group: 'Workspace', title: 'Command Center' };
  if (pathname.startsWith('/runs/')) return { group: 'Workspace', title: 'Run Trace & Replay' };
  if (pathname === '/runs') return { group: 'Workspace', title: 'Agent Run History' };
  if (pathname.startsWith('/leads/')) return { group: 'CRM & Dokumen', title: 'Partner Detail & Audit' };
  if (pathname === '/leads') return { group: 'CRM & Dokumen', title: 'Central CRM Directory' };
  if (pathname.startsWith('/documents/')) return { group: 'CRM & Dokumen', title: 'Document Previewer' };
  if (pathname === '/documents') return { group: 'CRM & Dokumen', title: 'Documents Library' };
  if (pathname === '/approvals') return { group: 'Outreach & Kontrol', title: 'Batch Approval Gate' };
  if (pathname === '/inbox') return { group: 'Outreach & Kontrol', title: 'Sandbox Inbox' };
  if (pathname === '/settings') return { group: 'Konfigurasi', title: 'Workspace & BYOK' };
  return { group: 'Workspace', title: 'TemuinRekan' };
}

function isItemActive(pathname: string, item: NavItem): boolean {
  if (item.matchPrefix) {
    return pathname === item.matchPrefix || pathname.startsWith(`${item.matchPrefix}/`);
  }
  return pathname === item.to;
}

function readStoredCollapseState(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

interface SidebarNavContentProps {
  pathname: string;
  pendingApprovalCount: number;
  workspaceId: string | null;
  businessName: string | null;
  onLogout: () => void;
  collapsed?: boolean;
}

function SidebarNavContent({
  pathname,
  pendingApprovalCount,
  workspaceId,
  businessName,
  onLogout,
  collapsed = false,
}: SidebarNavContentProps) {
  const isCompact = collapsed;

  const renderLink = (item: NavItem) => {
    const active = isItemActive(pathname, item);
    const Icon = item.icon;

    if (isCompact) {
      return (
        <li key={item.to} className="flex justify-center">
          <Link
            to={item.to}
            title={
              item.showPendingBadge && pendingApprovalCount > 0
                ? `${item.label} (${pendingApprovalCount} menunggu)`
                : item.label
            }
            aria-label={
              item.showPendingBadge
                ? `${item.label} (${pendingApprovalCount} menunggu persetujuan)`
                : item.label
            }
            aria-current={active ? 'page' : undefined}
            className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
              active
                ? 'bg-white text-rail shadow-[0_6px_18px_-6px_rgba(0,0,0,0.45)]'
                : 'text-rail-muted hover:bg-rail-surface hover:text-white'
            }`}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
            {item.showPendingBadge && pendingApprovalCount > 0 ? (
              <motion.span
                key={pendingApprovalCount}
                initial={{ scale: 0.85, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-pastel-butter px-1 font-mono text-[10px] font-semibold tabular-nums text-[#5C430B] ring-2 ring-rail"
              >
                {pendingApprovalCount}
              </motion.span>
            ) : null}
          </Link>
        </li>
      );
    }

    const linkNode = (
      <Link
        to={item.to}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13.5px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:min-h-[40px] ${
          active
            ? 'bg-white font-semibold text-rail shadow-[0_6px_18px_-6px_rgba(0,0,0,0.35)]'
            : 'text-rail-muted hover:bg-rail-surface hover:text-white'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : 'text-rail-muted'}`}
            strokeWidth={active ? 2 : 1.75}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.showPendingBadge ? (
          <motion.span
            key={pendingApprovalCount}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            aria-label={`${pendingApprovalCount} draf menunggu persetujuan`}
            className={`inline-flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums ${
              pendingApprovalCount > 0
                ? 'bg-pastel-butter text-[#5C430B]'
                : active
                  ? 'bg-panel-muted text-ink-secondary'
                  : 'bg-rail-elevated text-rail-muted'
            }`}
          >
            {pendingApprovalCount}
          </motion.span>
        ) : null}
      </Link>
    );

    return <li key={item.to}>{linkNode}</li>;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav
        aria-label="Navigasi workspace desktop"
        className={`no-scrollbar min-h-0 flex-1 overflow-y-auto ${
          isCompact ? 'space-y-2 px-2 py-2.5' : 'space-y-3.5 px-3 py-3'
        }`}
      >
        {SIDEBAR_GROUPS.map((group, groupIndex) => (
          <div key={group.label}>
            {isCompact ? (
              groupIndex > 0 ? (
                <div className="mx-auto mb-2 h-px w-5 bg-white/10" aria-hidden="true" />
              ) : null
            ) : (
              <p className="mb-1 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-rail-muted/70">
                {group.label}
              </p>
            )}

            <ul className={isCompact ? 'space-y-1.5' : 'space-y-0.5'}>{group.items.map(renderLink)}</ul>
          </div>
        ))}
      </nav>

      <div className={`shrink-0 border-t border-white/10 ${isCompact ? 'px-2 py-2.5' : 'p-3'}`}>
        {isCompact ? (
          <div className="flex flex-col items-center gap-1.5">
            <Link
              to="/"
              title="Beranda"
              aria-label="Kembali ke Beranda"
              className="flex h-9 w-9 items-center justify-center rounded-full text-rail-muted transition-colors hover:bg-rail-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Home className="h-[17px] w-[17px]" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            {workspaceId ? (
              <button
                type="button"
                onClick={onLogout}
                title="Keluar sesi"
                aria-label="Keluar sesi workspace"
                className="flex h-9 w-9 items-center justify-center rounded-full text-rail-muted transition-colors hover:bg-rail-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <LogOut className="h-[17px] w-[17px]" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <Link
                to="/login"
                title="Masuk workspace"
                aria-label="Masuk workspace"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-rail-surface text-white transition-colors hover:bg-rail-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <LogIn className="h-[17px] w-[17px]" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-rail-surface/90 px-3 py-2.5">
            <p className="truncate text-xs font-medium text-white">
              {businessName ?? 'Sesi Workspace Belum Aktif'}
            </p>
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-rail-muted"
              title={workspaceId ?? 'Belum masuk sesi'}
            >
              {workspaceId ?? 'no-workspace-session'}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {workspaceId ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-[9px] bg-white px-2.5 text-xs font-semibold text-rail transition-colors hover:bg-pastel-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Masuk</span>
                </Link>
              )}
              <Link
                to="/"
                className="inline-flex min-h-[34px] items-center justify-center rounded-[9px] px-2.5 text-xs font-medium text-rail-muted transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                Beranda
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export interface AppLayoutProps {
  children?: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const {
    workspaceId,
    workspace,
    pendingApprovalCount,
    modelSource,
    isResetting,
    resetDemo,
    logout,
  } = useWorkspace();
  const { pendingCount: demoPendingCount, resetDemoStore } = useDemoData();
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readStoredCollapseState);

  const effectivePendingCount = demoPendingCount > 0 ? demoPendingCount : pendingApprovalCount;
  const isMoreRouteActive = MOBILE_MORE_ITEMS.some((item) => isItemActive(location.pathname, item));

  useEffect(() => {
    setMobileMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMoreOpen]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileMoreOpen(false);
      }
    };
    if (mq.matches) {
      setMobileMoreOpen(false);
    }
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }, [sidebarCollapsed]);

  const pageMeta = getPageMeta(location.pathname);

  const handleConfirmReset = async () => {
    resetDemoStore();
    await resetDemo();
    setResetDialogOpen(false);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-white text-ink-primary lg:items-start lg:gap-3.5 lg:bg-background lg:p-3.5">
      {/* Desktop collapsible floating Deep Forest sidebar sized to content */}
      <aside
        aria-label="Sidebar navigasi utama"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className={`sticky top-3.5 hidden h-fit max-h-[calc(100dvh-1.75rem)] shrink-0 flex-col overflow-hidden rounded-[24px] border border-white/[0.12] bg-rail text-rail-ink shadow-[0_22px_52px_-20px_rgba(12,24,19,0.5),0_8px_20px_-8px_rgba(12,24,19,0.24)] transition-[width] duration-200 ease-out lg:flex ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`flex h-[60px] shrink-0 items-center border-b border-white/10 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5'
          }`}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-expanded={false}
              aria-label="Perbesar sidebar navigasi"
              title="Buka sidebar"
              className="group relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-rail-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <span className="inline-flex items-center justify-center transition-all duration-150 group-hover:scale-75 group-hover:opacity-0 group-focus-visible:scale-75 group-focus-visible:opacity-0">
                <BrandLogo variant="mark" tone="rail" size="sm" />
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex scale-75 items-center justify-center rounded-full bg-rail-surface text-white opacity-0 transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
              >
                <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.85} />
              </span>
            </button>
          ) : (
            <>
              <Link
                to="/dashboard"
                title="TemuinRekan Dashboard"
                className="flex min-w-0 items-center rounded-xl py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <BrandLogo variant="horizontal" tone="rail" size="sm" />
              </Link>

              <button
                type="button"
                onClick={toggleSidebar}
                aria-expanded={true}
                aria-label="Perkecil sidebar navigasi"
                title="Perkecil sidebar"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-rail-surface text-rail-muted transition-colors hover:bg-rail-elevated hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <SidebarNavContent
          pathname={location.pathname}
          pendingApprovalCount={effectivePendingCount}
          workspaceId={workspaceId}
          businessName={workspace?.business_name ?? null}
          onLogout={logout}
          collapsed={sidebarCollapsed}
        />
      </aside>

      {/* Rounded light workspace sheet paired with floating Deep Forest sidebar */}
      <div className="flex min-h-[100dvh] min-w-0 flex-1 flex-col bg-white lg:min-h-[calc(100dvh-1.75rem)] lg:rounded-[24px] lg:border lg:border-[rgba(55,53,47,0.08)] lg:shadow-[0_14px_38px_-22px_rgba(22,42,34,0.16)]">
        <header className="sticky top-0 z-30 h-[64px] border-b border-[rgba(55,53,47,0.07)] bg-white/90 backdrop-blur-md lg:rounded-t-[24px]">
          <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                to="/dashboard"
                aria-label="Beranda Dashboard TemuinRekan"
                className="flex shrink-0 items-center rounded-full focus-visible:outline-none lg:hidden"
              >
                <BrandLogo size="sm" />
              </Link>

              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold leading-tight text-ink-primary">
                  {pageMeta.title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span
                className="hidden max-w-[168px] items-center truncate rounded-full border border-[rgba(55,53,47,0.08)] bg-panel-muted px-3 py-1 font-mono text-xs text-ink-secondary md:inline-flex"
                title={workspaceId ? `Workspace aktif: ${workspaceId}` : 'Belum masuk sesi workspace'}
              >
                {workspaceId ?? 'no-session'}
              </span>

              <Link
                to="/settings"
                aria-label={`Sumber AI aktif: ${modelSource === 'BYOK' ? 'BYOK' : 'System AI'}. Buka pengaturan.`}
                className="rounded-full focus-visible:outline-none"
              >
                <Badge
                  variant={modelSource === 'BYOK' ? 'pastelSky' : 'pastelSage'}
                  className="h-7 gap-1.5 px-3 font-mono text-[11.5px]"
                >
                  <Cpu className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{modelSource === 'BYOK' ? 'BYOK' : 'System AI'}</span>
                </Badge>
              </Link>

              <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="rounded-full px-3 sm:px-3.5">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="sm:hidden">Reset</span>
                    <span className="hidden sm:inline">Reset Data Demo</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Reset Data Demo Workspace?</DialogTitle>
                    <DialogDescription>
                      Seluruh data transaksi (mitra, dokumen, riwayat run, dan antrean approval)
                      pada workspace aktif akan dihapus dan dikembalikan ke 3 data contoh awal.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary" disabled={isResetting}>
                        Batal
                      </Button>
                    </DialogClose>
                    <Button
                      variant="destructiveSolid"
                      onClick={() => void handleConfirmReset()}
                      disabled={isResetting}
                    >
                      {isResetting ? 'Mereset...' : 'Ya, Reset Data Demo'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:py-6">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>

      {/* Mobile & Tablet (<1024px) Floating Liquid Glass Tray for Secondary Routes */}
      <AnimatePresence>
        {mobileMoreOpen ? (
          <>
            <motion.button
              type="button"
              aria-label="Tutup menu lainnya"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileMoreOpen(false)}
              className="fixed inset-0 z-40 bg-[#162A22]/20 backdrop-blur-[2px] lg:hidden"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi lainnya"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="liquid-glass-sheet fixed inset-x-3 bottom-[84px] z-50 mx-auto w-[min(calc(100vw-1.5rem),460px)] rounded-[26px] p-4 sm:bottom-[92px] lg:hidden"
            >
              <div className="flex items-center justify-between gap-2 pb-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink-primary">
                    {workspace?.business_name ?? 'Workspace TemuinRekan'}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink-muted">
                    {workspaceId ?? 'no-workspace-session'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-label="Tutup menu lainnya"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/70 text-ink-secondary ring-1 ring-[rgba(22,42,34,0.08)] transition-colors hover:bg-white hover:text-ink-primary"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {MOBILE_MORE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(location.pathname, item);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMoreOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[48px] items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13px] transition-all duration-150',
                        active
                          ? 'liquid-glass-pill-active font-semibold text-primary'
                          : 'bg-white/55 font-medium text-ink-primary ring-1 ring-[rgba(22,42,34,0.07)] hover:bg-white/85',
                      )}
                    >
                      <Icon
                        className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-ink-secondary')}
                        strokeWidth={active ? 2 : 1.75}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-[rgba(22,42,34,0.08)] pt-3">
                <Link
                  to="/"
                  onClick={() => setMobileMoreOpen(false)}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-white/65 px-3 text-xs font-medium text-ink-primary ring-1 ring-[rgba(22,42,34,0.08)] transition-colors hover:bg-white"
                >
                  <Home className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Beranda</span>
                </Link>
                {workspaceId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      logout();
                    }}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-rail px-3 text-xs font-medium text-white transition-colors hover:bg-rail-surface"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMoreOpen(false)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary/90"
                  >
                    <LogIn className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                    <span>Masuk</span>
                  </Link>
                )}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      {/* Mobile & Tablet (<1024px) Floating Liquid Glass Bottom Navigation Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
        <nav
          aria-label="Navigasi bawah workspace"
          className="liquid-glass-dock pointer-events-auto mx-auto grid w-full max-w-[460px] grid-cols-5 items-center gap-0.5 rounded-full p-1.5 sm:max-w-[520px] sm:gap-1"
        >
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = !mobileMoreOpen && isItemActive(location.pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMoreOpen(false)}
                aria-current={active ? 'page' : undefined}
                aria-label={
                  item.showPendingBadge && effectivePendingCount > 0
                    ? `${item.label} (${effectivePendingCount} menunggu)`
                    : item.label
                }
                className={cn(
                  'relative z-10 flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  active ? 'text-primary' : 'text-ink-primary/80 hover:text-ink-primary',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="workspace-liquid-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="liquid-glass-pill-active absolute inset-0 -z-10 rounded-full"
                  />
                ) : null}
                <span className="relative inline-flex">
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={active ? 2.1 : 1.75}
                    aria-hidden="true"
                  />
                  {item.showPendingBadge && effectivePendingCount > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#DC3D35] px-1 font-mono text-[9.5px] font-semibold tabular-nums text-white ring-2 ring-white/90">
                      {effectivePendingCount}
                    </span>
                  ) : null}
                </span>
                <span className={cn('truncate text-[10px] leading-tight sm:text-[11px]', active ? 'font-semibold' : 'font-medium')}>
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            aria-expanded={mobileMoreOpen}
            aria-label="Menu navigasi lainnya"
            className={cn(
              'relative z-10 flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
              mobileMoreOpen || isMoreRouteActive
                ? 'text-primary'
                : 'text-ink-primary/80 hover:text-ink-primary',
            )}
          >
            {mobileMoreOpen || isMoreRouteActive ? (
              <motion.span
                layoutId="workspace-liquid-active"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="liquid-glass-pill-active absolute inset-0 -z-10 rounded-full"
              />
            ) : null}
            <LayoutGrid
              className="h-[18px] w-[18px] shrink-0"
              strokeWidth={mobileMoreOpen || isMoreRouteActive ? 2.1 : 1.75}
              aria-hidden="true"
            />
            <span
              className={cn(
                'truncate text-[10px] leading-tight sm:text-[11px]',
                mobileMoreOpen || isMoreRouteActive ? 'font-semibold' : 'font-medium',
              )}
            >
              Lainnya
            </span>
          </button>
        </nav>
      </div>
    </div>
  );
}
