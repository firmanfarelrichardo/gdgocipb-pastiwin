import {
  WorkspaceSettingsResponseSchema,
  type BusinessRole,
  type CommunicationTone,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  FileCheck2,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';
import { cn } from '@/lib/utils';

const STEPS = [
  { id: 1, title: 'Identitas', icon: Building2 },
  { id: 2, title: 'Konteks AI', icon: Sparkles },
  { id: 3, title: 'Gaya & Fakta', icon: BookOpen },
  { id: 4, title: 'Selesai', icon: Check },
] as const;

const ROLE_OPTIONS: Array<{ id: BusinessRole; label: string; desc: string }> = [
  { id: 'BUYER', label: 'Cari Pemasok', desc: 'Mencari pabrik, distributor, atau PBF' },
  { id: 'SELLER', label: 'Tawarkan Produk/Jasa', desc: 'Mencari klien UMKM atau mitra B2B' },
  { id: 'BOTH', label: 'Dua Arah', desc: 'Membeli sekaligus menawarkan kerja sama' },
];

const ROLE_LABELS: Record<BusinessRole, string> = {
  BUYER: 'Pencari Pemasok / Vendor (Buyer)',
  SELLER: 'Penyedia Produk / Jasa (Seller)',
  BOTH: 'Kemitraan Dua Arah (Buyer & Seller)',
};

const TONE_OPTIONS: Array<{ id: CommunicationTone; label: string; desc: string }> = [
  {
    id: 'PROFESIONAL_HANGAT',
    label: 'Profesional Hangat',
    desc: 'Sopan, ramah, dan meyakinkan untuk B2B lokal.',
  },
  {
    id: 'FORMAL',
    label: 'Formal Korporat',
    desc: 'Bahasa baku dan terstruktur untuk instansi atau pabrik besar.',
  },
  {
    id: 'RINGKAS_LANGSUNG',
    label: 'Ringkas Langsung',
    desc: 'Padat ke inti penawaran tanpa basa-basi panjang.',
  },
];

const TONE_LABELS: Record<CommunicationTone, string> = {
  PROFESIONAL_HANGAT: 'Profesional Hangat',
  FORMAL: 'Formal Korporat',
  RINGKAS_LANGSUNG: 'Ringkas Langsung',
};

export function OnboardingPage() {
  const navigate = useNavigate();
  const { workspaceId, workspace, isLoading, refreshWorkspace } = useWorkspace();

  const [step, setStep] = useState<number>(1);
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [testEmail, setTestEmail] = useState('');

  const [businessRole, setBusinessRole] = useState<BusinessRole>('BUYER');
  const [businessSummary, setBusinessSummary] = useState('');
  const [valueProposition, setValueProposition] = useState('');
  const [operatingRegion, setOperatingRegion] = useState('');
  const [idealPartnerCriteria, setIdealPartnerCriteria] = useState('');
  const [budgetOrOrderRange, setBudgetOrOrderRange] = useState('');
  const [communicationTone, setCommunicationTone] =
    useState<CommunicationTone>('PROFESIONAL_HANGAT');
  const [knowledgeFacts, setKnowledgeFacts] = useState<string[]>([]);
  const [factDraft, setFactDraft] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace) return;
    setBusinessName(workspace.business_name);
    setBusinessType(workspace.business_type);
    setOwnerName(workspace.owner_name);
    setContactInfo(workspace.contact_info);
    setTestEmail(workspace.test_email ?? '');

    const ctx = workspace.business_context_json;
    if (ctx) {
      setBusinessRole(ctx.business_role);
      setBusinessSummary(ctx.business_summary);
      setValueProposition(ctx.value_proposition);
      setOperatingRegion(ctx.operating_region);
      setIdealPartnerCriteria(ctx.ideal_partner_criteria);
      setBudgetOrOrderRange(ctx.budget_or_order_range);
      setCommunicationTone(ctx.communication_tone);
      setKnowledgeFacts(ctx.knowledge_facts ?? []);
    }
  }, [workspace]);

  const total = STEPS.length;
  const isLast = step === total;
  const progress = (step / total) * 100;

  const validateStepOne = (): boolean => {
    if (
      !businessName.trim() ||
      !businessType.trim() ||
      !ownerName.trim() ||
      !contactInfo.trim()
    ) {
      setErrorMessage(
        'Lengkapi Nama Bisnis, Bidang Usaha, Nama Pemilik/PIC, dan Kontak Resmi terlebih dahulu.',
      );
      return false;
    }
    setErrorMessage(null);
    return true;
  };

  const handleGoToStep = (targetStep: number) => {
    if (targetStep > 1 && step === 1 && !validateStepOne()) {
      return;
    }
    setErrorMessage(null);
    setStep(targetStep);
  };

  const handleNext = () => {
    if (step === 1 && !validateStepOne()) {
      return;
    }
    setErrorMessage(null);
    setStep((current) => Math.min(current + 1, total));
  };

  const handleBack = () => {
    setErrorMessage(null);
    setStep((current) => Math.max(current - 1, 1));
  };

  const handleAddFact = () => {
    const cleaned = factDraft.trim();
    if (!cleaned) return;
    if (knowledgeFacts.includes(cleaned)) {
      setFactDraft('');
      return;
    }
    if (knowledgeFacts.length >= 25) {
      toast.info('Maksimal 25 fakta perusahaan.');
      return;
    }
    setKnowledgeFacts((prev) => [...prev, cleaned]);
    setFactDraft('');
  };

  const handleRemoveFact = (index: number) => {
    setKnowledgeFacts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleFinish = async () => {
    if (!workspaceId) {
      setErrorMessage('Belum ada sesi workspace aktif. Masuk terlebih dahulu.');
      return;
    }
    if (!validateStepOne()) {
      setStep(1);
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      const factsToSave = factDraft.trim()
        ? Array.from(new Set([...knowledgeFacts, factDraft.trim()]))
        : knowledgeFacts;

      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_name: businessName.trim(),
          business_type: businessType.trim(),
          owner_name: ownerName.trim(),
          contact_info: contactInfo.trim(),
          test_email: testEmail.trim() || null,
          business_context_json: {
            business_role: businessRole,
            business_summary: businessSummary.trim(),
            value_proposition: valueProposition.trim(),
            operating_region: operatingRegion.trim(),
            ideal_partner_criteria: idealPartnerCriteria.trim(),
            budget_or_order_range: budgetOrOrderRange.trim(),
            communication_tone: communicationTone,
            knowledge_facts: factsToSave,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });

      await refreshWorkspace();
      toast.success('Setup Konteks Bisnis AI Selesai', {
        description: `Workspace "${businessName.trim()}" siap digunakan.`,
      });
      navigate('/dashboard');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan konteks bisnis.';
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-ink-primary">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 top-12 h-72 w-72 rounded-full bg-[#B5D98C] opacity-[0.16] blur-[80px]" />
        <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-[#8CC5A6] opacity-[0.16] blur-[80px]" />
        <div className="editorial-grain absolute inset-0 opacity-[0.05]" />
      </div>

      <main className="relative z-10 flex w-full flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <Card className="mx-auto w-full max-w-2xl rounded-[24px] border-[rgba(55,53,47,0.08)] bg-white shadow-surface-2">
          <CardHeader className="gap-6 p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <Link
                to="/"
                className="flex min-w-0 items-center gap-2.5 rounded-[8px] py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <BrandLogo size="sm" />
              </Link>
              <Badge variant="pastelSage" className="shrink-0 font-mono">
                Langkah {step} dari {total}
              </Badge>
            </div>

            <div className="space-y-3.5">
              <Progress value={progress} aria-label={`Langkah ${step} dari ${total}`} />
              <ol className="flex items-center justify-between gap-1">
                {STEPS.map((s) => {
                  const active = s.id === step;
                  const done = s.id < step;
                  const Icon = s.icon;
                  return (
                    <li key={s.id} className="flex flex-1 justify-center">
                      <button
                        type="button"
                        onClick={() => handleGoToStep(s.id)}
                        aria-current={active ? 'step' : undefined}
                        className="group flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-1 text-center transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                      >
                        <span
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition-colors',
                            active && 'border-primary bg-primary text-white shadow-surface-1',
                            done && 'border-primary/35 bg-pastel-sage text-primary',
                            !active &&
                              !done &&
                              'border-[rgba(55,53,47,0.14)] bg-white text-ink-muted group-hover:border-primary/40 group-hover:text-ink-primary',
                          )}
                        >
                          {done ? (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <span
                          className={cn(
                            'text-xs font-medium',
                            active ? 'text-ink-primary' : 'text-ink-muted',
                          )}
                        >
                          {s.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </CardHeader>

          <CardContent className="min-h-[300px] px-5 pb-6 pt-0 sm:px-7">
            {!workspaceId ? (
              <div
                role="alert"
                className="space-y-3 rounded-2xl border border-status-cautionBorder bg-status-cautionBg/60 p-4 text-sm text-status-cautionText"
              >
                <p>
                  Belum ada sesi workspace aktif. Masuk lewat 1-Click Judge Login atau akun Anda terlebih dahulu.
                </p>
                <Button asChild size="sm" className="rounded-full">
                  <Link to="/login">Buka Halaman Login</Link>
                </Button>
              </div>
            ) : isLoading && !workspace ? (
              <div className="space-y-4 py-4" role="status" aria-label="Memuat profil workspace">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <div className="space-y-5">
                {errorMessage ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <p className="min-w-0 break-words">{errorMessage}</p>
                  </div>
                ) : null}

                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  {/* STEP 1: IDENTITAS USAHA */}
                  {step === 1 ? (
                    <div className="space-y-5">
                      <div className="space-y-1">
                        <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.015em] text-ink-primary">
                          Ceritakan tentang usaha Anda
                        </h1>
                        <p className="text-sm text-ink-muted">
                          Identitas ini tampil pada kop proposal, surat kerja sama, dan tanda tangan pesan ke calon mitra.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-business-name">Nama Bisnis / Perusahaan</Label>
                          <Input
                            id="onb-business-name"
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder="Contoh: Apotek Sehat Lampung"
                            required
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-business-type">Bidang Usaha</Label>
                          <Input
                            id="onb-business-type"
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            placeholder="Contoh: Apotek & Kesehatan"
                            required
                            disabled={isSaving}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-owner-name">Nama Pemilik / PIC</Label>
                          <Input
                            id="onb-owner-name"
                            value={ownerName}
                            onChange={(e) => setOwnerName(e.target.value)}
                            placeholder="Nama penanggung jawab"
                            required
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-contact-info">Kontak Resmi (WA / Telepon)</Label>
                          <Input
                            id="onb-contact-info"
                            value={contactInfo}
                            onChange={(e) => setContactInfo(e.target.value)}
                            placeholder="0812-xxxx-xxxx"
                            required
                            disabled={isSaving}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="onb-test-email">Email Uji / Pribadi (Opsional)</Label>
                        <Input
                          id="onb-test-email"
                          type="email"
                          value={testEmail}
                          onChange={(e) => setTestEmail(e.target.value)}
                          placeholder="email@bisnisanda.id"
                          disabled={isSaving}
                        />
                        <p className="text-xs text-ink-muted">
                          Digunakan bila Anda ingin menerima salinan uji email dari Batch Approval Gate.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 2: KONTEKS BISNIS UNTUK AI */}
                  {step === 2 ? (
                    <div className="space-y-5">
                      <div className="space-y-1">
                        <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.015em] text-ink-primary">
                          Konteks bisnis untuk Agen AI
                        </h1>
                        <p className="text-sm text-ink-muted">
                          AI memakai informasi ini saat mencari mitra, memberi skor audit, mengisi template .docx, dan menyusun proposal.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Peran Usaha Anda</Label>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          {ROLE_OPTIONS.map((option) => {
                            const active = businessRole === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={active}
                                disabled={isSaving}
                                onClick={() => setBusinessRole(option.id)}
                                className={cn(
                                  'min-h-[60px] cursor-pointer rounded-2xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                                  active
                                    ? 'border-primary bg-pastel-sage/60 shadow-surface-1'
                                    : 'border-[rgba(55,53,47,0.1)] bg-white hover:bg-panel-muted',
                                )}
                              >
                                <p className="text-xs font-semibold text-ink-primary">
                                  {option.label}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                                  {option.desc}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-region">Wilayah Operasi &amp; Target</Label>
                          <Input
                            id="onb-region"
                            value={operatingRegion}
                            onChange={(e) => setOperatingRegion(e.target.value)}
                            placeholder="Contoh: Bandar Lampung dan Lampung"
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-budget">Estimasi Volume / Anggaran</Label>
                          <Input
                            id="onb-budget"
                            value={budgetOrOrderRange}
                            onChange={(e) => setBudgetOrOrderRange(e.target.value)}
                            placeholder="Contoh: Rp 15-50 juta/bulan"
                            disabled={isSaving}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="onb-summary">Ringkasan Usaha &amp; Produk/Jasa</Label>
                        <Textarea
                          id="onb-summary"
                          rows={2}
                          value={businessSummary}
                          onChange={(e) => setBusinessSummary(e.target.value)}
                          placeholder="Jelaskan produk atau jasa utama yang usaha Anda jalankan atau butuhkan."
                          disabled={isSaving}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-value">Keunggulan Usaha</Label>
                          <Textarea
                            id="onb-value"
                            rows={2}
                            value={valueProposition}
                            onChange={(e) => setValueProposition(e.target.value)}
                            placeholder="Izin lengkap, order rutin bulanan, SLA cepat, dll."
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-criteria">Kriteria Mitra Ideal</Label>
                          <Textarea
                            id="onb-criteria"
                            rows={2}
                            value={idealPartnerCriteria}
                            onChange={(e) => setIdealPartnerCriteria(e.target.value)}
                            placeholder="Pabrik/PBF resmi, rating >= 4.0, pengiriman cepat."
                            disabled={isSaving}
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 3: GAYA BAHASA & FAKTA PERUSAHAAN */}
                  {step === 3 ? (
                    <div className="space-y-5">
                      <div className="space-y-1">
                        <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.015em] text-ink-primary">
                          Gaya bahasa &amp; fakta perusahaan
                        </h1>
                        <p className="text-sm text-ink-muted">
                          Pilih nada komunikasi bawaan dan masukkan fakta penting agar AI menjawab akurat tanpa mengarang.
                        </p>
                      </div>

                      <div className="divide-y divide-[rgba(55,53,47,0.08)] rounded-2xl border border-[rgba(55,53,47,0.1)] bg-white">
                        {TONE_OPTIONS.map((option) => {
                          const active = communicationTone === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={active}
                              disabled={isSaving}
                              onClick={() => setCommunicationTone(option.id)}
                              className={cn(
                                'flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors first:rounded-t-2xl last:rounded-b-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                                active ? 'bg-pastel-sage/50' : 'hover:bg-panel-muted/60',
                              )}
                            >
                              <div className="space-y-0.5">
                                <p className="text-sm font-medium text-ink-primary">
                                  {option.label}
                                </p>
                                <p className="text-xs text-ink-muted">{option.desc}</p>
                              </div>
                              <span
                                className={cn(
                                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                                  active
                                    ? 'border-primary bg-primary text-white'
                                    : 'border-[rgba(55,53,47,0.2)] bg-white',
                                )}
                                aria-hidden="true"
                              >
                                {active ? <Check className="h-3 w-3" /> : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="onb-fact-input">
                          Fakta &amp; Kebijakan Resmi Perusahaan (Opsional)
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="onb-fact-input"
                            value={factDraft}
                            onChange={(e) => setFactDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddFact();
                              }
                            }}
                            placeholder="Contoh: Jam buka 08.00-21.00 WIB, izin SIA/SIPA aktif."
                            disabled={isSaving}
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={handleAddFact}
                            disabled={isSaving}
                            className="shrink-0 rounded-xl"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Tambah</span>
                          </Button>
                        </div>

                        <ul className="space-y-2 pt-1">
                          {knowledgeFacts.map((fact, index) => (
                            <li
                              key={`${fact}-${index}`}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(55,53,47,0.08)] bg-panel-muted/60 px-3.5 py-2.5"
                            >
                              <span className="flex min-w-0 items-center gap-2 text-xs text-ink-primary sm:text-sm">
                                <FileCheck2
                                  className="h-4 w-4 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                                <span className="break-words">{fact}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveFact(index)}
                                className="shrink-0 cursor-pointer text-xs font-medium text-ink-muted transition-colors hover:text-status-dangerText"
                              >
                                Hapus
                              </button>
                            </li>
                          ))}
                          {knowledgeFacts.length === 0 ? (
                            <li className="rounded-xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-5 text-center text-xs text-ink-muted">
                              Belum ada fakta ditambahkan. Tambahkan jam operasional, izin legal, atau ketentuan order di atas.
                            </li>
                          ) : null}
                        </ul>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 4: RINGKASAN & SIMPAN */}
                  {step === 4 ? (
                    <div className="space-y-5">
                      <div className="flex flex-col items-center gap-3 pt-1 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pastel-sage text-primary">
                          <Check className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <div className="space-y-1">
                          <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.015em] text-ink-primary">
                            Semua siap digunakan
                          </h1>
                          <p className="text-sm text-ink-muted">
                            Tinjau ringkasan konteks bisnis Anda sebelum masuk ke workspace. Data ini dapat diubah kapan saja di Settings.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-panel-muted/60 p-4 sm:p-5">
                        <dl className="space-y-3 text-sm">
                          <SummaryRow
                            label="Nama Bisnis"
                            value={businessName.trim() || 'Belum diisi'}
                          />
                          <Separator />
                          <SummaryRow
                            label="Bidang & Peran"
                            value={`${businessType.trim() || '-'} (${ROLE_LABELS[businessRole]})`}
                          />
                          <Separator />
                          <SummaryRow
                            label="Pemilik & Kontak"
                            value={`${ownerName.trim() || '-'} | ${contactInfo.trim() || '-'}`}
                          />
                          <Separator />
                          <SummaryRow
                            label="Wilayah & Anggaran"
                            value={
                              operatingRegion.trim() || budgetOrOrderRange.trim()
                                ? `${operatingRegion.trim() || '-'} | ${budgetOrOrderRange.trim() || '-'}`
                                : 'Belum diisi'
                            }
                          />
                          <Separator />
                          <SummaryRow
                            label="Gaya Bahasa AI"
                            value={TONE_LABELS[communicationTone]}
                          />
                          <Separator />
                          <SummaryRow
                            label="Fakta Perusahaan"
                            value={`${knowledgeFacts.length} poin tersimpan`}
                          />
                        </dl>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              </div>
            )}
          </CardContent>

          {workspaceId ? (
            <CardFooter className="justify-between gap-3 border-t border-[rgba(55,53,47,0.06)] px-5 py-4 sm:px-7">
              <Button
                type="button"
                variant="secondary"
                onClick={handleBack}
                disabled={step === 1 || isSaving}
                className="min-h-[40px] rounded-full px-4 sm:min-h-[38px]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali</span>
              </Button>

              <div className="flex items-center gap-3">
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[38px] items-center px-2 text-xs font-medium text-ink-muted transition-colors hover:text-ink-primary"
                >
                  Lewati
                </Link>

                {isLast ? (
                  <Button
                    type="button"
                    onClick={() => void handleFinish()}
                    disabled={isSaving}
                    className="min-h-[40px] rounded-full px-5 sm:min-h-[38px]"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <span>Simpan &amp; Masuk Dashboard</span>
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleNext}
                    disabled={isSaving}
                    className="min-h-[40px] rounded-full px-5 sm:min-h-[38px]"
                  >
                    <span>Lanjut</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </CardFooter>
          ) : null}
        </Card>
      </main>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="break-words font-medium text-ink-primary sm:text-right">{value}</dd>
    </div>
  );
}
