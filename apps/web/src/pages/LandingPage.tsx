import { WorkspaceAuthSessionResponseSchema } from '@temuinrekan/shared';
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BRAND_VISUAL_ASSETS,
  BrandLogo,
  FeatureIcon,
  type FeatureIconName,
} from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';
import { cn } from '@/lib/utils';

type ShowcaseTab = 'audit' | 'documents' | 'approval';

const SECTION_LINKS: Array<{
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}> = [
  { href: '#produk', label: 'Produk', shortLabel: 'Produk', icon: LayoutDashboard },
  { href: '#cara-kerja', label: 'Cara Kerja', shortLabel: 'Alur', icon: Layers },
  { href: '#skenario', label: 'Skenario', shortLabel: 'Skenario', icon: SlidersHorizontal },
  { href: '#keamanan', label: 'Keamanan', shortLabel: 'Aman', icon: ShieldCheck },
];

const AGENT_PIPELINE_STAGES: Array<{
  step: string;
  name: string;
  engine: string;
  summary: string;
  icon: FeatureIconName;
}> = [
  {
    step: '01',
    name: 'Mini CEO Orchestrator',
    engine: 'plan_subtasks',
    summary: 'Memecah prompt menjadi sub-tugas dan rubrik berbobot tepat 100 poin.',
    icon: 'agent-orchestrator',
  },
  {
    step: '02',
    name: 'Prospect & Auditor Agent',
    engine: 'Google Places + Evidence',
    summary: 'Mengambil data bisnis resmi lalu menilai kelayakan disertai kutipan bukti.',
    icon: 'agent-auditor',
  },
  {
    step: '03',
    name: 'Document & Proposal Agent',
    engine: 'PDF / .docx / React-PDF',
    summary: 'Melampirkan PDF jadi, auto-fill variabel .docx, atau merender Proposal PDF.',
    icon: 'agent-document',
  },
  {
    step: '04',
    name: 'Outreach & Reviser Agent',
    engine: 'WhatsApp / Email · 2x Revisi',
    summary: 'Menyiapkan draf personal ke antrean persetujuan tanpa kirim sepihak.',
    icon: 'agent-outreach',
  },
];

const CASE_STUDIES = {
  apotek: {
    tabLabel: 'Apotek -> Pabrik Obat',
    persona: 'Pemilik Apotek · Lampung',
    modeLabel: 'Auto-Fill Template .docx',
    modeBadge: 'pastelLavender' as const,
    prompt:
      'Cari 5 pabrik obat atau distributor PBF resmi aktif di Lampung dengan rating minimal 4.0 dan kontak kantor untuk suplai apotek.',
    outcome:
      'Apotek eceran digugurkan otomatis; surat kerja sama .docx terisi per pabrik lalu masuk Batch Approval Gate.',
    rubric: [
      { label: 'Kesesuaian Pabrik / PBF Resmi', weight: 35 },
      { label: 'Status Aktif & Reputasi (>= 4,0)', weight: 25 },
      { label: 'Kelengkapan Kontak Kantor B2B', weight: 25 },
      { label: 'Kedekatan Wilayah Lampung', weight: 15 },
    ],
  },
  developer: {
    tabLabel: 'Developer -> Klinik & UMKM',
    persona: 'Solo Developer / Agensi Mikro',
    modeLabel: 'Proposal PDF via AI',
    modeBadge: 'pastelButter' as const,
    prompt:
      'Cari 5 klinik kesehatan atau UMKM aktif di Lampung yang belum punya situs web resmi atau antreannya masih manual.',
    outcome:
      'Setiap klinik lolos menerima Proposal PDF 3 paket (Basic, Pro, Enterprise) beserta draf email siap tinjau.',
    rubric: [
      { label: 'Celah Digitalisasi (tanpa web/booking)', weight: 40 },
      { label: 'Volume Pelanggan & Ulasan Aktif', weight: 25 },
      { label: 'Kesesuaian Kategori Klinik / UMKM', weight: 20 },
      { label: 'Kontak Pengambil Keputusan', weight: 15 },
    ],
  },
};

const DOCUMENT_MODES: Array<{
  mode: string;
  title: string;
  tag: string;
  description: string;
  icon: FeatureIconName;
}> = [
  {
    mode: 'UPLOADED_PDF',
    title: 'Unggah PDF Jadi',
    tag: 'Tier 0 · 0 LLM call',
    description: 'Ekstrak ringkasan profil usaha PDF lalu lampirkan ke tiap mitra yang lolos.',
    icon: 'doc-uploaded-pdf',
  },
  {
    mode: 'FILLED_DOCX',
    title: 'Auto-Fill Template .docx',
    tag: 'docxtemplater',
    description: 'Isi otomatis {{placeholder}} tiap mitra tanpa merusak kop surat Word Anda.',
    icon: 'doc-filled-docx',
  },
  {
    mode: 'AI_PDF',
    title: 'Proposal PDF via AI',
    tag: 'React-PDF + Zod',
    description: 'Render proposal bermerek berisi temuan audit, solusi, dan 3 pilihan paket.',
    icon: 'doc-ai-pdf',
  },
];

const SAFETY_GUARANTEES: Array<{
  code: string;
  title: string;
  text: string;
  icon: FeatureIconName;
}> = [
  {
    code: 'Hard Lock',
    title: 'Nol Kirim Tanpa Persetujuan',
    text: 'Fungsi kirim tidak diekspos ke LLM; hanya aktif lewat klik manusia di Approval Gate.',
    icon: 'feature-approval-gate',
  },
  {
    code: 'Idempoten',
    title: 'Anti-Kirim Ganda',
    text: 'Optimistic locking menahan klik ganda paralel pada persetujuan tunggal maupun massal.',
    icon: 'feature-sandbox-inbox',
  },
  {
    code: 'Isolasi Sesi',
    title: 'Workspace Terpisah & RLS',
    text: 'Setiap sesi demo terisolasi per workspace_id dengan 7 tabel database terkunci RLS.',
    icon: 'feature-judge-isolation',
  },
  {
    code: 'BYOK',
    title: '5 Provider AES-256-GCM',
    text: 'Pakai System AI bawaan atau kunci pribadi OpenAI, Gemini, Anthropic, DeepSeek, OpenRouter.',
    icon: 'feature-byok-vault',
  },
];

const SHOWCASE_CRITERIA = [
  { name: 'Kesesuaian Pabrik / PBF', score: 33, max: 35 },
  { name: 'Reputasi & Rating (4,7)', score: 23, max: 25 },
  { name: 'Kelengkapan Kontak B2B', score: 20, max: 25 },
  { name: 'Wilayah Lampung', score: 12, max: 15 },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { setSession } = useWorkspace();
  const [isJudgeLoading, setIsJudgeLoading] = useState(false);
  const [judgeError, setJudgeError] = useState<string | null>(null);
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('audit');
  const [previewSelected, setPreviewSelected] = useState<string[]>(['farma', 'klinik']);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('#produk');

  useEffect(() => {
    const sectionIds = SECTION_LINKS.map((item) => item.href.slice(1));

    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 24);

      const atPageBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
      if (atPageBottom) {
        setActiveSection(`#${sectionIds[sectionIds.length - 1]}`);
        return;
      }

      let current = `#${sectionIds[0]}`;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 180) {
          current = `#${id}`;
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleJudgeLogin = async (destination: '/dashboard' | '/command-center' = '/dashboard') => {
    setJudgeError(null);
    setIsJudgeLoading(true);
    try {
      const session = await apiFetch('/api/workspace/judge-login', {
        method: 'POST',
        workspaceId: null,
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await setSession(session.workspaceId, session.workspace);
      toast.success(`Workspace demo siap (${session.workspaceId}).`);
      navigate(destination);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyiapkan workspace demo.';
      setJudgeError(message);
      toast.error(message);
    } finally {
      setIsJudgeLoading(false);
    }
  };

  const togglePreviewApproval = (id: string) => {
    setPreviewSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-ink-primary">
      {/* Subtle botanical ambient backdrop for Public & Showcase Mode */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[820px] overflow-hidden">
        <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-[#B5D98C] opacity-[0.17] blur-[90px]" />
        <div className="absolute right-0 top-20 h-[420px] w-[420px] rounded-full bg-[#8CC5A6] opacity-[0.16] blur-[90px]" />
        <div className="absolute left-1/3 top-64 h-80 w-80 rounded-full bg-[#C6E4F1] opacity-[0.15] blur-[90px]" />
        <div className="absolute inset-x-0 top-0 h-full bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.75)_0%,rgba(245,249,244,0)_74%)]" />
        <div className="editorial-grain absolute inset-0 opacity-[0.05]" />
      </div>

      {/* Floating Glassmorphism Navigation */}
      <header className="pointer-events-none sticky top-3 z-40 mt-3 px-3 sm:top-4 sm:mt-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            'pointer-events-auto mx-auto flex w-full items-center justify-between gap-3 rounded-full px-3 sm:px-4 transition-[max-width,height,background,box-shadow,border-color] duration-300 ease-out motion-reduce:transition-none',
            isScrolled
              ? 'glass-navbar-scrolled h-[56px] max-w-[920px]'
              : 'glass-navbar h-[60px] max-w-[1180px]',
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to="/"
              aria-label="Beranda TemuinRekan"
              className="flex min-w-0 items-center rounded-full p-0.5 transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none"
            >
              <BrandLogo size="sm" />
            </Link>
          </div>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
            {SECTION_LINKS.map((item) => {
              const isActive = activeSection === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'location' : undefined}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors duration-200',
                    isActive
                      ? 'bg-[#E6F1EB]/90 text-[#1F5E43] shadow-[inset_0_0_0_1px_rgba(46,125,91,0.16)]'
                      : 'text-ink-secondary hover:bg-white/75 hover:text-ink-primary',
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="min-h-[40px] rounded-full px-3 text-ink-primary hover:bg-white/75 sm:min-h-[34px] sm:px-3.5"
            >
              <Link to="/login">Masuk</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-[40px] rounded-full px-3.5 shadow-[0_6px_16px_-6px_rgba(46,125,91,0.55)] sm:min-h-[34px] sm:px-4"
              onClick={() => void handleJudgeLogin('/dashboard')}
              disabled={isJudgeLoading}
            >
              {isJudgeLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Menyiapkan...</span>
                </>
              ) : (
                <span>Demo 1-Klik</span>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Section 1: Launch Hero + Interactive Full-Width App Showcase */}
        <section
          id="produk"
          className="mx-auto w-full max-w-[1240px] scroll-mt-24 px-4 pb-16 pt-9 sm:px-6 sm:pb-24 sm:pt-12 lg:px-8 lg:pt-14"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
            className="mx-auto max-w-3xl text-center"
          >
            <h1 className="font-serif text-[40px] font-normal leading-[1.06] tracking-[-0.03em] text-ink-primary sm:text-[56px] lg:text-[66px]">
              Temukan mitra B2B yang tepat, setujui sebelum{' '}
              <span className="italic text-primary underline decoration-brand-highlight decoration-[6px] underline-offset-4">
                pesan keluar
              </span>
              .
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              Multi-agen riset bisnis, audit berbasis bukti, dan personalisasi dokumen kerja sama
              dalam satu ruang kerja.
            </p>

            {judgeError ? (
              <div
                role="alert"
                className="mx-auto mt-4 flex max-w-md items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3 text-left text-xs text-status-dangerText"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="min-w-0 break-words">{judgeError}</p>
              </div>
            ) : null}

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:items-center">
              <Button
                type="button"
                size="lg"
                className="rounded-full px-7"
                onClick={() => void handleJudgeLogin('/dashboard')}
                disabled={isJudgeLoading}
              >
                {isJudgeLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menyiapkan Workspace...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Masuk Demo Juri (1-Klik)</span>
                  </>
                )}
              </Button>
              <Button asChild variant="secondary" size="lg" className="rounded-full px-6">
                <Link to="/command-center">
                  <span>Buka Ruang Kerja</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </motion.div>

          {/* Flagship Interactive Product Window framed in the exact Deep Forest Rail */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.2, 0.7, 0.2, 1] }}
            className="mx-auto mt-12 max-w-[1080px]"
          >
            <div className="flex overflow-hidden rounded-[28px] bg-rail p-2 shadow-[0_30px_70px_-28px_rgba(22,42,34,0.42)] sm:p-2.5">
              {/* Interactive Miniature Left Rail */}
              <div className="hidden w-14 shrink-0 flex-col items-center justify-between py-3 sm:flex">
                <div className="flex flex-col items-center gap-4">
                  <BrandLogo variant="mark" tone="rail" size="sm" />
                  <div className="flex flex-col items-center gap-2 pt-1">
                    {(
                      [
                        { id: 'audit', label: 'Pratinjau Audit Rubrik', icon: LayoutDashboard },
                        { id: 'documents', label: 'Pratinjau Dokumen 3 Mode', icon: FileText },
                        { id: 'approval', label: 'Pratinjau Batch Approval Gate', icon: ShieldCheck },
                      ] as const
                    ).map((nav) => {
                      const Icon = nav.icon;
                      const active = showcaseTab === nav.id;
                      return (
                        <button
                          key={nav.id}
                          type="button"
                          onClick={() => setShowcaseTab(nav.id)}
                          aria-label={nav.label}
                          aria-pressed={active}
                          title={nav.label}
                          className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                            active
                              ? 'bg-white text-rail shadow-sm'
                              : 'text-rail-muted hover:bg-rail-surface hover:text-white'
                          }`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <span className="h-2 w-2 rounded-full bg-[#B5D98C]" aria-hidden="true" />
              </div>

              {/* Floating Pure-White Interactive Workspace Sheet */}
              <div className="min-w-0 flex-1 rounded-[22px] bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(55,53,47,0.07)] pb-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'audit', label: '1. Audit Rubrik' },
                        { id: 'documents', label: '2. Dokumen 3 Mode' },
                        { id: 'approval', label: '3. Batch Approval' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setShowcaseTab(tab.id)}
                        aria-pressed={showcaseTab === tab.id}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          showcaseTab === tab.id
                            ? 'bg-rail text-white'
                            : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <Badge variant="pastelSage" className="font-mono text-[11px]">
                    Preset 1 · Lampung
                  </Badge>
                </div>

                {/* Showcase View 1: Audit Rubrik */}
                {showcaseTab === 'audit' ? (
                  <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="min-w-0 space-y-4 lg:col-span-7">
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div className="rounded-2xl bg-pastel-lavender p-3">
                          <p className="text-[11px] font-medium text-[#4C3861]">Kandidat</p>
                          <p className="mt-1 font-mono text-xl font-semibold text-rail">5</p>
                        </div>
                        <div className="rounded-2xl bg-pastel-sage p-3">
                          <p className="text-[11px] font-medium text-[#1E4B35]">Lolos</p>
                          <p className="mt-1 font-mono text-xl font-semibold text-rail">3</p>
                        </div>
                        <div className="rounded-2xl bg-pastel-sky p-3">
                          <p className="text-[11px] font-medium text-[#1E4A66]">Dokumen</p>
                          <p className="mt-1 font-mono text-xl font-semibold text-rail">3</p>
                        </div>
                        <div className="rounded-2xl bg-pastel-butter p-3">
                          <p className="text-[11px] font-medium text-[#61480E]">Approval</p>
                          <p className="mt-1 font-mono text-xl font-semibold text-rail">2</p>
                        </div>
                      </div>

                      <div className="space-y-3 rounded-2xl border border-[rgba(55,53,47,0.08)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-ink-primary">
                              PT Farma Nusantara Lampung
                            </p>
                            <p className="text-xs text-ink-muted">Pabrik Farmasi &amp; PBF · Bandar Lampung</p>
                          </div>
                          <Badge variant="pastelSage" className="font-mono tabular-nums">
                            88/100 · Lolos
                          </Badge>
                        </div>

                        <div className="space-y-2">
                          {SHOWCASE_CRITERIA.map((item) => (
                            <div key={item.name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-ink-secondary">{item.name}</span>
                                <span className="font-mono tabular-nums text-ink-primary">
                                  {item.score}/{item.max}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-pastel-sage">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${Math.round((item.score / item.max) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0 space-y-3 rounded-2xl bg-panel-muted p-4 lg:col-span-5">
                      <p className="text-xs font-semibold text-ink-primary">Bukti Kutipan Audit</p>
                      <blockquote className="rounded-xl bg-white p-3.5 text-xs leading-relaxed text-ink-secondary shadow-surface-1">
                        Status OPERATIONAL, rating 4,7 (48 ulasan), tersedia kontak kantor resmi
                        dan kategori Pedagang Besar Farmasi.
                      </blockquote>

                      <div className="rounded-xl border border-status-dangerBorder/70 bg-white p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-ink-primary">
                            Apotek Eceran Sejahtera
                          </span>
                          <Badge variant="danger" className="font-mono text-[10.5px]">
                            0/100 · Gugur
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11.5px] text-ink-muted">
                          Gagal hard filter: apotek ritel eceran, rating 3,7, tanpa kontak kantor.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Showcase View 2: 3 Document Modes */}
                {showcaseTab === 'documents' ? (
                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-3 rounded-2xl border border-[rgba(55,53,47,0.08)] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink-primary">
                          Auto-Fill Template .docx
                        </span>
                        <Badge variant="pastelLavender">Mode 2</Badge>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="rounded-xl bg-panel-muted p-2.5">
                          <code className="font-mono text-[11px] text-primary-hover">{'{{nama_mitra}}'}</code>
                          <p className="mt-0.5 font-medium text-ink-primary">PT Farma Nusantara Lampung</p>
                        </div>
                        <div className="rounded-xl bg-panel-muted p-2.5">
                          <code className="font-mono text-[11px] text-primary-hover">{'{{alasan_kecocokan}}'}</code>
                          <p className="mt-0.5 text-ink-secondary">
                            Distributor PBF resmi aktif di Bandar Lampung (rating 4,7).
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-[rgba(55,53,47,0.08)] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink-primary">
                          Proposal PDF via AI
                        </span>
                        <Badge variant="pastelButter">Mode 3</Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-xl bg-panel-muted p-2.5">
                          <p className="font-mono text-[10.5px] text-ink-muted">Basic</p>
                          <p className="mt-1 font-mono font-semibold text-ink-primary">4,5 jt</p>
                        </div>
                        <div className="rounded-xl border border-primary bg-pastel-sage/55 p-2.5">
                          <p className="font-mono text-[10.5px] font-semibold text-primary-hover">Pro</p>
                          <p className="mt-1 font-mono font-semibold text-rail">8,5 jt</p>
                        </div>
                        <div className="rounded-xl bg-panel-muted p-2.5">
                          <p className="font-mono text-[10.5px] text-ink-muted">Enterprise</p>
                          <p className="mt-1 font-mono font-semibold text-ink-primary">15 jt</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Showcase View 3: Interactive Batch Approval */}
                {showcaseTab === 'approval' ? (
                  <div className="mt-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rail px-4 py-2.5 text-xs text-white">
                      <span className="inline-flex items-center gap-2 font-mono">
                        <Lock className="h-3.5 w-3.5 text-[#B5D98C]" aria-hidden="true" />
                        <span>{previewSelected.length} draf dipilih · Hard Lock aktif</span>
                      </span>
                      <Link
                        to="/approvals"
                        className="rounded-full bg-white px-3 py-1 font-semibold text-rail transition-colors hover:bg-pastel-sage"
                      >
                        Buka Approval Gate
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {[
                        {
                          id: 'farma',
                          name: 'PT Farma Nusantara Lampung',
                          channel: 'WhatsApp',
                          excerpt: 'Surat permohonan suplai apotek (.docx) siap dilampirkan.',
                        },
                        {
                          id: 'klinik',
                          name: 'Klinik Pratama Sehat Ceria',
                          channel: 'Email',
                          excerpt: 'Proposal PDF digitalisasi antrean paket Pro siap dikirim.',
                        },
                      ].map((item) => {
                        const checked = previewSelected.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => togglePreviewApproval(item.id)}
                            aria-pressed={checked}
                            className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                              checked
                                ? 'border-primary bg-pastel-sage/45'
                                : 'border-[rgba(55,53,47,0.08)] bg-white hover:bg-panel-muted'
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border ${
                                checked
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-[rgba(55,53,47,0.25)] bg-white'
                              }`}
                              aria-hidden="true"
                            >
                              {checked ? <Check className="h-3 w-3" /> : null}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-ink-primary">
                                  {item.name}
                                </span>
                                <Badge variant={item.channel === 'WhatsApp' ? 'pastelSage' : 'pastelSky'}>
                                  {item.channel}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-ink-secondary">{item.excerpt}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>
        </section>

        {/* Section 2: Editorial Workflow + 4-Agent Architecture (5:7 Split) */}
        <section
          id="cara-kerja"
          aria-labelledby="cara-kerja-heading"
          className="scroll-mt-24 border-t border-[rgba(55,53,47,0.08)] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto grid w-full max-w-[1240px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
              <h2
                id="cara-kerja-heading"
                className="font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[36px]"
              >
                Dari satu perintah ke penawaran siap kirim.
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                1 Orchestrator dan 3 agen spesialis bekerja transparan di atas Central CRM dengan
                jejak eksekusi real-time.
              </p>
              <div className="overflow-hidden rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-background shadow-surface-1">
                <img
                  src={BRAND_VISUAL_ASSETS.heroWorkflow.src}
                  width={BRAND_VISUAL_ASSETS.heroWorkflow.width}
                  height={BRAND_VISUAL_ASSETS.heroWorkflow.height}
                  alt={BRAND_VISUAL_ASSETS.heroWorkflow.alt}
                  decoding="async"
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>

            <ol className="min-w-0 divide-y divide-[rgba(55,53,47,0.08)] border-y border-[rgba(55,53,47,0.08)] lg:col-span-7">
              {AGENT_PIPELINE_STAGES.map((stage) => (
                <li
                  key={stage.step}
                  className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:items-start sm:gap-5"
                >
                  <div className="flex items-center gap-3 sm:col-span-2 sm:flex-col sm:items-start sm:gap-1.5">
                    <FeatureIcon name={stage.icon} framed size={24} frameTone="sage" />
                    <span className="font-mono text-xs font-medium text-primary">{stage.step}</span>
                  </div>
                  <div className="min-w-0 space-y-1.5 sm:col-span-10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-ink-primary">{stage.name}</h3>
                      <Badge variant="plain" className="rounded-full font-mono text-[11px]">
                        {stage.engine}
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-ink-secondary">{stage.summary}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Section 3: Interactive B2B Scenario Switcher */}
        <section
          id="skenario"
          aria-labelledby="skenario-heading"
          className="scroll-mt-24 border-t border-[rgba(55,53,47,0.08)] bg-background py-16 sm:py-24"
        >
          <div className="mx-auto w-full max-w-[1240px] space-y-8 px-4 sm:px-6 lg:px-8">
            <h2
              id="skenario-heading"
              className="max-w-2xl font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[36px]"
            >
              Satu rubrik adaptif untuk kebutuhan B2B yang berlawanan.
            </h2>

            <Tabs defaultValue="apotek" className="w-full min-w-0">
              <TabsList className="w-full justify-start sm:w-auto">
                <TabsTrigger value="apotek">{CASE_STUDIES.apotek.tabLabel}</TabsTrigger>
                <TabsTrigger value="developer">{CASE_STUDIES.developer.tabLabel}</TabsTrigger>
              </TabsList>

              {(['apotek', 'developer'] as const).map((key) => {
                const scenario = CASE_STUDIES[key];
                return (
                  <TabsContent key={key} value={key} className="mt-6">
                    <div className="grid grid-cols-1 gap-6 rounded-[24px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-7 lg:grid-cols-12">
                      <div className="min-w-0 space-y-4 lg:col-span-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="pastelSage">{scenario.persona}</Badge>
                          <Badge variant={scenario.modeBadge}>{scenario.modeLabel}</Badge>
                        </div>
                        <blockquote className="rounded-2xl bg-panel-muted p-4 text-sm italic leading-relaxed text-ink-primary">
                          &ldquo;{scenario.prompt}&rdquo;
                        </blockquote>
                        <p className="text-sm leading-relaxed text-ink-secondary">
                          {scenario.outcome}
                        </p>
                      </div>

                      <div className="min-w-0 space-y-4 rounded-2xl bg-panel-muted p-5 lg:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink-primary">
                            Rubrik Kualifikasi Dinamis
                          </h3>
                          <span className="font-mono text-xs font-semibold text-primary-hover">
                            100 pts
                          </span>
                        </div>
                        <ul className="space-y-3">
                          {scenario.rubric.map((criterion) => (
                            <li key={criterion.label} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-ink-primary">{criterion.label}</span>
                                <span className="shrink-0 font-mono font-semibold tabular-nums text-primary-hover">
                                  {criterion.weight} pts
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${criterion.weight * 2}%` }}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="rounded-full"
                          onClick={() => void handleJudgeLogin('/command-center')}
                          disabled={isJudgeLoading}
                        >
                          Uji Skenario di Command Center
                        </Button>
                      </div>
                    </div>
                  </TabsContent>
                );
              })}
            </Tabs>
          </div>
        </section>

        {/* Section 4: 3 Document Modes Hairline Editorial Trio */}
        <section className="border-t border-[rgba(55,53,47,0.08)] bg-white py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1240px] space-y-10 px-4 sm:px-6 lg:px-8">
            <h2 className="max-w-xl font-serif text-[28px] font-medium leading-[1.18] tracking-[-0.02em] sm:text-[34px]">
              Pakai berkas sendiri atau biarkan agen menyusunnya.
            </h2>

            <div className="grid grid-cols-1 divide-y divide-[rgba(55,53,47,0.08)] border-y border-[rgba(55,53,47,0.08)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              {DOCUMENT_MODES.map((item) => (
                <div key={item.mode} className="space-y-3 py-6 lg:px-7 lg:first:pl-0 lg:last:pr-0">
                  <div className="flex items-center justify-between gap-2">
                    <FeatureIcon name={item.icon} framed size={24} frameTone="sage" />
                    <span className="font-mono text-[11px] text-ink-muted">{item.tag}</span>
                  </div>
                  <h3 className="text-base font-semibold text-ink-primary">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: Deep Forest Security & Launch CTA Band */}
        <section id="keamanan" aria-labelledby="keamanan-heading" className="scroll-mt-24 bg-white pb-16 sm:pb-24">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 rounded-[28px] bg-rail p-6 text-rail-ink sm:p-10 lg:grid-cols-12 lg:items-center lg:p-12">
              <div className="min-w-0 space-y-5 lg:col-span-5">
                <h2
                  id="keamanan-heading"
                  className="font-serif text-[28px] font-medium leading-[1.16] tracking-[-0.02em] text-white sm:text-[36px]"
                >
                  Otomatisasi cepat, kendali tetap di tangan Anda.
                </h2>
                <p className="text-sm leading-relaxed text-rail-muted">
                  Akses penuh seragam tanpa tier paket, siap uji mandiri langsung dari browser.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    type="button"
                    size="lg"
                    className="rounded-full bg-white px-6 text-rail shadow-none hover:bg-pastel-sage hover:text-rail"
                    onClick={() => void handleJudgeLogin('/dashboard')}
                    disabled={isJudgeLoading}
                  >
                    {isJudgeLoading ? 'Menyiapkan...' : 'Mulai Demo 1-Klik'}
                  </Button>
                  <Link
                    to="/settings"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:bg-rail-surface"
                  >
                    <KeyRound className="h-4 w-4 text-[#B5D98C]" aria-hidden="true" />
                    <span>Pengaturan BYOK</span>
                  </Link>
                </div>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                {SAFETY_GUARANTEES.map((item) => (
                  <div
                    key={item.code}
                    className="rounded-2xl border border-white/10 bg-rail-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <FeatureIcon name={item.icon} framed size={20} frameTone="white" />
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#B5D98C]">
                        {item.code}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-rail-muted">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-rail text-rail-ink">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-3 px-4 pb-28 pt-7 text-xs text-rail-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 lg:pb-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandLogo tone="rail" size="sm" />
            <span className="text-white/25">|</span>
            <span>Tech League 2026 · GDGoC IPB University · MIT</span>
          </div>
          <nav aria-label="Tautan footer" className="flex flex-wrap items-center gap-4">
            <Link to="/login" className="transition-colors hover:text-white">
              Login
            </Link>
            <Link to="/dashboard" className="transition-colors hover:text-white">
              Dashboard
            </Link>
            <Link to="/command-center" className="transition-colors hover:text-white">
              Command Center
            </Link>
            <Link to="/settings" className="transition-colors hover:text-white">
              BYOK
            </Link>
          </nav>
        </div>
      </footer>

      {/* Mobile & Tablet (<1024px) Floating Liquid Glass Bottom Navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
        <nav
          aria-label="Navigasi bawah landing page"
          className="liquid-glass-dock pointer-events-auto mx-auto grid w-full max-w-[440px] grid-cols-4 items-center gap-1 rounded-full p-1.5 sm:max-w-[500px]"
        >
          {SECTION_LINKS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'relative z-10 flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
                  isActive ? 'text-primary' : 'text-ink-primary/80 hover:text-ink-primary',
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="landing-liquid-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="liquid-glass-pill-active absolute inset-0 -z-10 rounded-full"
                  />
                ) : null}
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.1 : 1.75} aria-hidden="true" />
                <span className={cn('truncate text-[10.5px] leading-tight sm:text-[11px]', isActive ? 'font-semibold' : 'font-medium')}>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </span>
              </a>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
