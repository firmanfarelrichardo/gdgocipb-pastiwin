import { WorkspaceAuthSessionResponseSchema } from '@temuinrekan/shared';
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Menu,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const SECTION_LINKS = [
  { href: '#alur-agen', label: 'Alur Agen' },
  { href: '#studi-kasus', label: 'Studi Kasus B2B' },
  { href: '#mode-dokumen', label: '3 Mode Dokumen' },
  { href: '#approval-gate', label: 'Approval Gate' },
];

const AGENT_PIPELINE_STAGES = [
  {
    step: '01',
    name: 'Mini CEO Orchestrator',
    tier: 'deepseek-reasoner · Tier 2',
    tools: 'plan_subtasks',
    summary:
      'Memvalidasi konteks B2B, memecah perintah menjadi sub-tugas terstruktur, dan menyusun Dynamic Qualification Rubric berbobot tepat 100 poin sesuai syarat pengguna.',
  },
  {
    step: '02',
    name: 'Prospect & Auditor Agent',
    tier: 'Tier 0 + deepseek-reasoner',
    tools: 'search_business_directory · evaluate_partner_rubric · upsert_lead_crm',
    summary:
      'Mengambil data bisnis resmi dari Google Places API (New) dengan cache 24 jam dan fallback direktori sintetis, lalu memberi skor disertai bukti kutipan (evidence) agar tidak mengarang fakta.',
  },
  {
    step: '03',
    name: 'Document & Proposal Agent',
    tier: 'Tier 0 (Mode 1) / deepseek-reasoner',
    tools: 'prepare_cooperation_doc',
    summary:
      'Menyiapkan lampiran PDF jadi tanpa memanggil LLM, mengisi otomatis variabel {{placeholder}} pada template .docx milik Anda, atau merender Proposal PDF bermerek bisnis via React-PDF.',
  },
  {
    step: '04',
    name: 'Outreach & Reviser Agent',
    tier: 'deepseek-chat · Tier 1',
    tools: 'stage_outreach_draft · revise_outreach_draft',
    summary:
      'Menyusun draf penawaran WhatsApp atau Email yang merujuk hasil audit & tautan dokumen resmi, menguncinya pada status PENDING_APPROVAL, dan merevisi maks. 2x jika ditolak manusia.',
  },
];

const CASE_STUDIES = {
  apotek: {
    tabLabel: 'Apotek -> Pabrik Obat / PBF',
    persona: 'Pemilik Apotek di Lampung',
    prompt:
      'Cari 5 pabrik obat atau distributor PBF resmi yang masih aktif beroperasi di Lampung dengan rating minimal 4.0 dan memiliki kontak kantor untuk kerja sama suplai apotek.',
    docMode: 'Mode 2: Auto-Fill Template .docx',
    docDetail:
      'Mengisi variabel {{nama_mitra}}, {{alamat_mitra}}, {{alasan_kecocokan}}, {{tanggal}}, dan {{nama_pengirim}} tanpa merusak kop surat resmi.',
    rubric: [
      { label: 'Kesesuaian Pabrik / PBF Resmi (bukan apotek eceran)', weight: 35 },
      { label: 'Status Operasional & Reputasi Ulasan (>= 4.0)', weight: 25 },
      { label: 'Kelengkapan Kontak Kantor B2B (telepon / web)', weight: 25 },
      { label: 'Kedekatan Wilayah Lampung', weight: 15 },
    ],
    outcome:
      'Apotek eceran dan bisnis tidak aktif digugurkan otomatis; pabrik yang lolos masuk Batch Approval Gate untuk dikirim serentak ke Sandbox Inbox.',
  },
  developer: {
    tabLabel: 'Developer -> Klinik & UMKM',
    persona: 'Solo Developer / Agensi Mikro',
    prompt:
      'Cari 5 klinik kesehatan atau UMKM kuliner aktif di wilayah target yang belum memiliki situs web resmi atau ulasannya menunjukkan kendala antrean/pemesanan digital.',
    docMode: 'Mode 3: Generate Proposal PDF via AI',
    docDetail:
      'Memetakan temuan celah digitalisasi ke 3 tingkatan paket (Basic, Pro, Enterprise) dalam Proposal PDF bermerek bisnis pengirim.',
    rubric: [
      { label: 'Celah Digitalisasi (belum punya web / booking online)', weight: 40 },
      { label: 'Aktivitas & Volume Pelanggan (jumlah ulasan aktif)', weight: 25 },
      { label: 'Kesesuaian Kategori Klinik / UMKM', weight: 20 },
      { label: 'Ketersediaan Kontak Pengambilan Keputusan', weight: 15 },
    ],
    outcome:
      'Setiap UMKM lolos mendapat Proposal PDF spesifik plus draf penawaran personal yang bisa diedit manual atau direvisi AI lewat Reject & Regenerate.',
  },
} as const;

const DOCUMENT_MODES = [
  {
    code: '01',
    mode: 'UPLOADED_PDF',
    title: 'Unggah Dokumen PDF Jadi',
    engine: 'Tier 0 · pdf-parse · 0 LLM call',
    description:
      'Unggah profil usaha atau surat kerja sama PDF (maks. 5 MB). Teks ringkasannya diekstrak secara deterministik untuk konteks draf pesan, lalu tautannya dilampirkan ke tiap mitra lolos.',
    icon: FileText,
  },
  {
    code: '02',
    mode: 'FILLED_DOCX',
    title: 'Auto-Fill Template .docx',
    engine: 'docxtemplater + pizzip',
    description:
      'Deteksi otomatis seluruh {{placeholder}} dari berkas Word Anda, lalu isi nilainya secara personal per calon mitra tanpa merusak tata letak atau kop surat asli.',
    icon: FileCode2,
  },
  {
    code: '03',
    mode: 'AI_PDF',
    title: 'Generate Proposal PDF via AI',
    engine: '@react-pdf/renderer + Zod',
    description:
      'Cocok ketika Anda belum memiliki berkas proposal. Agen memetakan celah audit, solusi, serta 3 paket layanan tervalidasi Zod menjadi PDF bermerek bisnis Anda.',
    icon: Layers,
  },
];

const SAFETY_GUARANTEES = [
  {
    code: 'FR-03',
    title: 'Architectural Hard Lock',
    text: 'Fungsi pengiriman pesan tidak pernah didaftarkan sebagai tool LLM. Pengiriman hanya bisa dipicu klik manusia pada endpoint terautentikasi di /approvals.',
  },
  {
    code: 'FR-04',
    title: 'Optimistic Locking Anti-Ganda',
    text: 'Persetujuan tunggal maupun massal memakai kunci status PENDING_APPROVAL sehingga klik ganda paralel selalu aman (request kedua ditolak 409).',
  },
  {
    code: 'FR-05',
    title: 'Isolasi Sesi Multi-Juri + RLS Deny-All',
    text: 'Setiap sesi demo memakai workspace_id terpisah di belakang Express API, sementara 7 tabel Supabase dikunci RLS default deny-all.',
  },
  {
    code: 'BYOK',
    title: 'Multi-Provider Terenkripsi AES-256-GCM',
    text: 'Mendukung System AI bawaan (DeepSeek + fallback Gemini) sekaligus API Key pribadi untuk OpenAI, Gemini, Anthropic, DeepSeek, dan OpenRouter.',
  },
];

const HERO_PREVIEW_CRITERIA = [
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
      toast.success(`Workspace demo terisolasi siap (${session.workspaceId}).`);
      navigate(destination);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyiapkan workspace demo.';
      setJudgeError(message);
      toast.error(message);
    } finally {
      setIsJudgeLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-ink-primary">
      {/* Ambient botanical glow defined in docs/Design.md Section 2B for Public & Showcase Mode */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden">
        <div className="absolute -left-24 top-8 h-96 w-96 rounded-full bg-[#B5D98C] opacity-[0.18] blur-[80px]" />
        <div className="absolute right-0 top-16 h-[420px] w-[420px] rounded-full bg-[#8CC5A6] opacity-[0.17] blur-[80px]" />
        <div className="absolute left-1/3 top-48 h-80 w-80 rounded-full bg-[#C6E4F1] opacity-[0.16] blur-[80px]" />
        <div className="absolute right-1/4 top-96 h-72 w-72 rounded-full bg-[#EEF5E2] opacity-[0.18] blur-[80px]" />
        <div className="absolute inset-x-0 top-0 h-full bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.72)_0%,rgba(245,249,244,0)_72%)]" />
      </div>

      <header className="sticky top-0 z-30 border-b border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Buka menu navigasi halaman utama"
                >
                  <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left">
                <SheetHeader>
                  <SheetTitle className="font-serif text-lg font-medium">TemuinRekan</SheetTitle>
                  <SheetDescription>Sistem Operasi Multi-Agen B2B</SheetDescription>
                </SheetHeader>
                <nav aria-label="Navigasi mobile halaman utama" className="mt-2 flex flex-col gap-1">
                  {SECTION_LINKS.map((item) => (
                    <SheetClose asChild key={item.href}>
                      <a
                        href={item.href}
                        className="flex min-h-[44px] items-center rounded-[10px] px-3 py-2 text-sm text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
                      >
                        {item.label}
                      </a>
                    </SheetClose>
                  ))}
                  <Separator className="my-2" />
                  <SheetClose asChild>
                    <Link
                      to="/login"
                      className="flex min-h-[44px] items-center rounded-[10px] px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface-subtle"
                    >
                      Masuk dengan Akun Demo
                    </Link>
                  </SheetClose>
                  <Button
                    type="button"
                    className="mt-2 w-full"
                    onClick={() => void handleJudgeLogin('/dashboard')}
                    disabled={isJudgeLoading}
                  >
                    {isJudgeLoading ? 'Menyiapkan...' : 'Masuk sebagai Juri (1-Click)'}
                  </Button>
                </nav>
              </SheetContent>
            </Sheet>

            <Link
              to="/"
              className="flex min-w-0 items-center gap-2.5 rounded-[8px] py-1 focus-visible:outline-none"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary font-serif text-sm font-semibold text-white shadow-surface-1">
                TR
              </span>
              <span className="truncate font-serif text-lg font-medium tracking-[-0.02em]">
                TemuinRekan
              </span>
            </Link>
          </div>

          <nav
            aria-label="Navigasi utama halaman publik"
            className="hidden items-center gap-1 lg:flex"
          >
            {SECTION_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-[8px] px-3 py-1.5 text-[13.5px] font-medium text-ink-secondary transition-colors hover:bg-brand-tint/60 hover:text-primary-hover"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link to="/login">Masuk</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => void handleJudgeLogin('/dashboard')}
              disabled={isJudgeLoading}
            >
              {isJudgeLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  <span>Menyiapkan...</span>
                </>
              ) : (
                <span>Masuk sebagai Juri (1-Click)</span>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* Section 1: Asymmetric Editorial Hero (7:5) */}
        <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pt-20">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
              className="min-w-0 space-y-6 lg:col-span-7"
            >
              <h1 className="font-serif text-[40px] font-normal leading-[1.06] tracking-[-0.03em] text-ink-primary sm:text-[54px] lg:text-[66px]">
                Cari, nilai, dan tawarkan mitra B2B tanpa kehilangan{' '}
                <span className="italic text-primary underline decoration-brand-highlight decoration-[6px] underline-offset-4">
                  kendali
                </span>
                .
              </h1>

              <p className="max-w-xl text-[15px] leading-relaxed text-ink-secondary sm:text-base">
                TemuinRekan menjalankan 1 Mini CEO Orchestrator dan 3 agen spesialis di atas
                Central CRM untuk menemukan calon mitra lewat Google Places API, menilai kelayakan
                berdasarkan bukti, menyiapkan dokumen kerja sama 3 mode, lalu menahan seluruh
                pengiriman hingga Anda setujui.
              </p>

              {judgeError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <p className="min-w-0 break-words">{judgeError}</p>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => void handleJudgeLogin('/dashboard')}
                  disabled={isJudgeLoading}
                >
                  {isJudgeLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                      <span>Menyiapkan Workspace Demo...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Masuk sebagai Juri (1-Click)</span>
                    </>
                  )}
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link to="/login">Masuk dengan Akun Demo</Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Akses penuh seragam tanpa tier paket
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Workspace terisolasi per sesi juri
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
                  Mendukung BYOK 5 provider LLM
                </span>
              </div>
            </motion.div>

            <motion.aside
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.2, 0.7, 0.2, 1] }}
              aria-label="Contoh evaluasi rubrik dinamis TemuinRekan"
              className="min-w-0 lg:col-span-5"
            >
              <div className="rounded-2xl border border-[rgba(55,53,47,0.10)] bg-white p-5 shadow-surface-2 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Contoh Output · Preset 1
                  </span>
                  <Badge variant="route" className="font-mono tabular-nums">
                    88 / 100 · QUALIFIED
                  </Badge>
                </div>

                <div className="mt-3 space-y-0.5">
                  <p className="text-base font-semibold text-ink-primary">
                    PT Farma Nusantara Lampung
                  </p>
                  <p className="text-xs text-ink-muted">
                    Pabrik Farmasi &amp; PBF · Bandar Lampung · Ambang kelulusan 65
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {HERO_PREVIEW_CRITERIA.map((item) => {
                    const widthPct = Math.round((item.score / item.max) * 100);
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-ink-secondary">{item.name}</span>
                          <span className="shrink-0 font-mono tabular-nums text-ink-primary">
                            {item.score}/{item.max} pts
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-highlight">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <blockquote className="mt-4 rounded-r-lg border-l-2 border-primary bg-surface-subtle px-3 py-2 text-xs leading-relaxed text-ink-secondary">
                  Bukti audit: status OPERATIONAL, rating 4,7 (48 ulasan), tersedia nomor kantor
                  resmi dan katalog suplai grosir farmasi.
                </blockquote>

                <Separator className="my-4" />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <Lock className="h-3.5 w-3.5 text-status-cautionText" strokeWidth={1.75} aria-hidden="true" />
                    <span>Draf terkunci di Approval Gate</span>
                  </span>
                  <Badge variant="caution" className="font-mono text-[11px]">
                    PENDING_APPROVAL
                  </Badge>
                </div>
              </div>
            </motion.aside>
          </div>
        </section>

        {/* Section 2: Numbered Editorial Ledger for 1 Orchestrator + 3 Core Agents (4:8 Split) */}
        <section
          id="alur-agen"
          aria-labelledby="alur-agen-heading"
          className="border-t border-[rgba(55,53,47,0.08)] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Arsitektur Multi-Agen
              </p>
              <h2
                id="alur-agen-heading"
                className="font-serif text-[28px] font-medium leading-[1.18] tracking-[-0.02em] sm:text-[34px]"
              >
                Satu Orchestrator, tiga agen spesialis, nol kirim sepihak.
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Seluruh agen bekerja memakai 7 tool terstruktur di atas satu database CRM, mengalir
                real-time via Server-Sent Events (SSE), dengan circuit breaker otomatis ke Gemini
                apabila API utama sibuk lebih dari 15 detik.
              </p>
            </div>

            <ol className="min-w-0 divide-y divide-[rgba(55,53,47,0.08)] border-y border-[rgba(55,53,47,0.08)] lg:col-span-8">
              {AGENT_PIPELINE_STAGES.map((stage) => (
                <motion.li
                  key={stage.step}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
                  className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:gap-6"
                >
                  <div className="sm:col-span-2">
                    <span className="font-mono text-sm font-medium text-primary">{stage.step}</span>
                  </div>
                  <div className="min-w-0 space-y-2 sm:col-span-10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-ink-primary">{stage.name}</h3>
                      <Badge variant="plain" className="font-mono text-[11px]">
                        {stage.tier}
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-ink-secondary">{stage.summary}</p>
                    <p className="font-mono text-xs text-ink-muted">Tools: {stage.tools}</p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* Section 3: Interactive 2-Scenario B2B Case Switcher */}
        <section
          id="studi-kasus"
          aria-labelledby="studi-kasus-heading"
          className="border-t border-[rgba(55,53,47,0.08)] bg-background py-16 sm:py-24"
        >
          <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Rubrik Kualifikasi Dinamis
              </p>
              <h2
                id="studi-kasus-heading"
                className="font-serif text-[28px] font-medium leading-[1.18] tracking-[-0.02em] sm:text-[34px]"
              >
                Satu sistem untuk dua kebutuhan B2B yang berlawanan.
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Pemilik apotek membutuhkan pemasok mapan yang sudah memiliki reputasi kuat,
                sedangkan solo developer justru mencari UMKM yang belum optimal secara digital.
                Orchestrator menyusun rubrik 100 poin otomatis dari prompt Anda.
              </p>
            </div>

            <Tabs defaultValue="apotek" className="w-full min-w-0">
              <TabsList className="w-full justify-start sm:w-auto">
                <TabsTrigger value="apotek">{CASE_STUDIES.apotek.tabLabel}</TabsTrigger>
                <TabsTrigger value="developer">{CASE_STUDIES.developer.tabLabel}</TabsTrigger>
              </TabsList>

              {(['apotek', 'developer'] as const).map((key) => {
                const scenario = CASE_STUDIES[key];
                return (
                  <TabsContent key={key} value={key} className="mt-6">
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
                      className="grid grid-cols-1 gap-6 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-7 lg:grid-cols-12"
                    >
                      <div className="min-w-0 space-y-4 lg:col-span-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="default">{scenario.persona}</Badge>
                          <Badge variant="info">{scenario.docMode}</Badge>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-sm font-semibold text-ink-primary">
                            Goal Prompt Pengguna
                          </h3>
                          <blockquote className="rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-4 text-sm italic leading-relaxed text-ink-secondary">
                            &ldquo;{scenario.prompt}&rdquo;
                          </blockquote>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                            Penyiapan Dokumen &amp; Alur Akhir
                          </p>
                          <p className="text-sm leading-relaxed text-ink-secondary">
                            {scenario.docDetail}
                          </p>
                          <p className="text-sm leading-relaxed text-ink-secondary">
                            {scenario.outcome}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-4 rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-4 sm:p-5 lg:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink-primary">
                            Bobot Rubrik Dinamis
                          </h3>
                          <span className="font-mono text-xs font-medium tabular-nums text-primary">
                            Total = 100 pts
                          </span>
                        </div>
                        <ul className="space-y-3">
                          {scenario.rubric.map((criterion) => (
                            <li key={criterion.label} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="min-w-0 text-ink-primary">{criterion.label}</span>
                                <span className="shrink-0 font-mono font-medium tabular-nums text-primary-hover">
                                  {criterion.weight} pts
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-highlight">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${criterion.weight * 2}%` }}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                        <div className="pt-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleJudgeLogin('/command-center')}
                            disabled={isJudgeLoading}
                          >
                            Uji Skenario Ini di Command Center
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  </TabsContent>
                );
              })}
            </Tabs>
          </div>
        </section>

        {/* Section 4: Asymmetric 5:7 Split for 3 Document Modes + Approval Gate & BYOK */}
        <section
          id="mode-dokumen"
          aria-labelledby="mode-dokumen-heading"
          className="border-t border-[rgba(55,53,47,0.08)] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="min-w-0 space-y-6 lg:col-span-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                  3 Mode Dokumen Kerja Sama
                </p>
                <h2
                  id="mode-dokumen-heading"
                  className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[32px]"
                >
                  Pakai berkas sendiri atau biarkan agen menyusunnya.
                </h2>
              </div>

              <div className="divide-y divide-[rgba(55,53,47,0.08)] border-y border-[rgba(55,53,47,0.08)]">
                {DOCUMENT_MODES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.mode} className="space-y-1.5 py-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink-primary">
                          <Icon className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                          <span>{item.title}</span>
                        </h3>
                        <span className="font-mono text-[11px] text-ink-muted">{item.mode}</span>
                      </div>
                      <p className="font-mono text-[11.5px] text-primary-hover">{item.engine}</p>
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              id="approval-gate"
              className="min-w-0 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-background p-5 sm:p-8 lg:col-span-7"
            >
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Batch Human Approval Gate &amp; Keamanan</span>
                </p>
                <h2 className="font-serif text-[26px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[30px]">
                  Kendali manusia terkunci di level arsitektur, bukan sekadar prompt.
                </h2>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {SAFETY_GUARANTEES.map((item) => (
                  <div
                    key={item.code}
                    className="min-w-0 rounded-xl border border-[rgba(55,53,47,0.08)] bg-white p-4 shadow-surface-1"
                  >
                    <span className="font-mono text-[11px] font-medium text-primary">
                      {item.code}
                    </span>
                    <h3 className="mt-1 text-sm font-semibold text-ink-primary">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{item.text}</p>
                  </div>
                ))}
              </div>

              <Separator className="my-6" />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-primary">
                    Siap mencoba alur kerja lengkap di browser?
                  </p>
                  <p className="text-xs text-ink-muted">
                    Akun demo standar juga tersedia di halaman login (
                    <code className="font-mono">juri.demo@temuinrekan.id</code>).
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    onClick={() => void handleJudgeLogin('/dashboard')}
                    disabled={isJudgeLoading}
                  >
                    {isJudgeLoading ? 'Menyiapkan...' : 'Masuk sebagai Juri (1-Click)'}
                  </Button>
                  <Button asChild variant="secondary">
                    <Link to="/settings">
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Pengaturan BYOK</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[rgba(55,53,47,0.08)] bg-white">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-sm font-medium text-ink-primary">TemuinRekan</span>
            <span>|</span>
            <span>Tech League 2026 (GDGoC IPB University) · Lisensi MIT</span>
          </div>
          <nav aria-label="Tautan footer" className="flex flex-wrap items-center gap-4">
            <Link to="/login" className="hover:text-ink-primary">
              Login
            </Link>
            <Link to="/dashboard" className="hover:text-ink-primary">
              Dashboard
            </Link>
            <Link to="/command-center" className="hover:text-ink-primary">
              Command Center
            </Link>
            <Link to="/settings" className="hover:text-ink-primary">
              BYOK Settings
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
