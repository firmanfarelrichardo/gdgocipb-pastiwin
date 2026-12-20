import {
  Building2,
  Cpu,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useWorkspace } from '@/hooks/useWorkspace';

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

interface SidebarNavContentProps {
  pathname: string;
  pendingApprovalCount: number;
  workspaceId: string | null;
  businessName: string | null;
  onLogout: () => void;
  inSheet?: boolean;
}

function SidebarNavContent({
  pathname,
  pendingApprovalCount,
  workspaceId,
  businessName,
  onLogout,
  inSheet = false,
}: SidebarNavContentProps) {
  const renderLink = (item: NavItem) => {
    const active = isItemActive(pathname, item);
    const Icon = item.icon;
    const linkNode = (
      <Link
        to={item.to}
        className={`flex min-h-[42px] items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-[13.5px] transition-colors sm:min-h-[38px] ${
          active
            ? 'bg-brand-tint font-medium text-primary-hover'
            : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : 'text-ink-muted'}`}
            strokeWidth={1.75}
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
            className={`inline-flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-[6px] border px-1.5 font-mono text-[11px] font-medium tabular-nums ${
              pendingApprovalCount > 0
                ? 'border-status-cautionBorder bg-status-cautionBg text-status-cautionText'
                : 'border-status-plainBorder bg-status-plainBg text-status-plainText'
            }`}
          >
            {pendingApprovalCount}
          </motion.span>
        ) : null}
      </Link>
    );

    if (inSheet) {
      return (
        <SheetClose asChild key={item.to}>
          {linkNode}
        </SheetClose>
      );
    }

    return <li key={item.to}>{linkNode}</li>;
  };

  return (
    <div className="flex h-full flex-col">
      <nav
        aria-label={inSheet ? 'Navigasi workspace mobile' : 'Navigasi workspace desktop'}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              {group.label}
            </p>
            {inSheet ? (
              <div className="space-y-0.5">{group.items.map(renderLink)}</div>
            ) : (
              <ul className="space-y-0.5">{group.items.map(renderLink)}</ul>
            )}
          </div>
        ))}
      </nav>

      <div className="border-t border-[rgba(55,53,47,0.08)] p-3">
        <div className="rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle px-3 py-2.5">
          <p className="truncate text-xs font-medium text-ink-primary">
            {businessName ?? 'Sesi Workspace Belum Aktif'}
          </p>
          <p
            className="mt-0.5 truncate font-mono text-[11px] text-ink-muted"
            title={workspaceId ?? 'Belum masuk sesi'}
          >
            {workspaceId ?? 'no-workspace-session'}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {workspaceId ? (
              <Button
                variant="outline"
                size="sm"
                className="h-8 min-h-[34px] flex-1 text-xs"
                onClick={onLogout}
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Keluar</span>
              </Button>
            ) : (
              <Button asChild variant="secondary" size="sm" className="h-8 min-h-[34px] flex-1 text-xs">
                <Link to="/login">
                  <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Masuk</span>
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="sm" className="h-8 min-h-[34px] px-2.5 text-xs">
              <Link to="/">Beranda</Link>
            </Button>
          </div>
        </div>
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
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const pageMeta = getPageMeta(location.pathname);

  const handleConfirmReset = async () => {
    await resetDemo();
    setResetDialogOpen(false);
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-background text-ink-primary">
      <aside className="sticky top-0 hidden h-[100dvh] w-[248px] shrink-0 flex-col border-r border-[rgba(55,53,47,0.08)] bg-white lg:flex">
        <div className="flex h-[60px] shrink-0 items-center gap-2.5 border-b border-[rgba(55,53,47,0.08)] px-4">
          <Link
            to="/dashboard"
            className="flex min-w-0 items-center gap-2.5 rounded-[8px] py-1 focus-visible:outline-none"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary font-serif text-sm font-semibold text-white shadow-surface-1">
              TR
            </span>
            <span className="truncate font-serif text-lg font-medium tracking-[-0.02em] text-ink-primary">
              TemuinRekan
            </span>
          </Link>
        </div>

        <SidebarNavContent
          pathname={location.pathname}
          pendingApprovalCount={pendingApprovalCount}
          workspaceId={workspaceId}
          businessName={workspace?.business_name ?? null}
          onLogout={logout}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 h-[60px] border-b border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]/85 backdrop-blur-md">
          <div className="mx-auto flex h-full w-full max-w-[1360px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="lg:hidden"
                    aria-label="Buka navigasi workspace"
                  >
                    <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0">
                  <SheetHeader className="border-b border-[rgba(55,53,47,0.08)] px-4 py-4">
                    <SheetTitle className="font-serif text-lg font-medium">TemuinRekan</SheetTitle>
                    <SheetDescription className="text-xs">
                      Navigasi 4 grup workspace B2B
                    </SheetDescription>
                  </SheetHeader>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <SidebarNavContent
                      pathname={location.pathname}
                      pendingApprovalCount={pendingApprovalCount}
                      workspaceId={workspaceId}
                      businessName={workspace?.business_name ?? null}
                      onLogout={logout}
                      inSheet
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="min-w-0">
                <p className="hidden text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted sm:block">
                  {pageMeta.group}
                </p>
                <p className="truncate text-sm font-semibold leading-tight text-ink-primary">
                  {pageMeta.title}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span
                className="hidden max-w-[168px] items-center truncate rounded-[8px] border border-[rgba(55,53,47,0.10)] bg-white/85 px-2.5 py-1 font-mono text-xs text-ink-secondary md:inline-flex"
                title={workspaceId ? `Workspace aktif: ${workspaceId}` : 'Belum masuk sesi workspace'}
              >
                {workspaceId ?? 'no-session'}
              </span>

              <Link
                to="/settings"
                aria-label={`Sumber AI aktif: ${modelSource === 'BYOK' ? 'BYOK' : 'System AI'}. Buka pengaturan.`}
                className="rounded-[6px] focus-visible:outline-none"
              >
                <Badge
                  variant={modelSource === 'BYOK' ? 'info' : 'plain'}
                  className="h-7 gap-1.5 px-2.5 font-mono text-[11.5px]"
                >
                  <Cpu className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{modelSource === 'BYOK' ? 'BYOK' : 'System AI'}</span>
                </Badge>
              </Link>

              <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="px-2.5 sm:px-3">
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
          <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
