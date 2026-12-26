import {
  WorkspaceSettingsResponseSchema,
  type BusinessRole,
  type CommunicationTone,
} from '@temuinrekan/shared';
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandLogo, FeatureIcon } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const ROLE_OPTIONS: Array<{ id: BusinessRole; label: string; desc: string }> = [
  { id: 'BUYER', label: 'Cari Pemasok / Vendor', desc: 'Mencari pabrik, distributor, atau PBF' },
  { id: 'SELLER', label: 'Tawarkan Jasa / Produk', desc: 'Mencari klien UMKM atau mitra B2B' },
  { id: 'BOTH', label: 'Kemitraan Dua Arah', desc: 'Membeli sekaligus menawarkan kerja sama' },
];

const TONE_OPTIONS: Array<{ id: CommunicationTone; label: string }> = [
  { id: 'PROFESIONAL_HANGAT', label: 'Profesional Hangat' },
  { id: 'FORMAL', label: 'Formal Korporat' },
  { id: 'RINGKAS_LANGSUNG', label: 'Ringkas Langsung' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { workspaceId, workspace, isLoading, refreshWorkspace } = useWorkspace();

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

  const handleAddFact = () => {
    const cleaned = factDraft.trim();
    if (!cleaned) return;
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) {
      setErrorMessage('Belum ada sesi workspace aktif. Masuk terlebih dahulu.');
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      const factsToSave = factDraft.trim()
        ? [...knowledgeFacts, factDraft.trim()]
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
      toast.success('Profil dan konteks bisnis AI berhasil disimpan.');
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

      <header className="relative z-10 bg-rail text-rail-ink">
        <div className="mx-auto flex h-[60px] w-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="flex min-w-0 items-center rounded-[8px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <BrandLogo tone="rail" size="sm" />
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex min-h-[36px] items-center rounded-full bg-white/10 px-3.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            Lewati ke Dashboard
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 items-center px-4 py-8 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
          className="w-full min-w-0 space-y-6"
        >
          <div className="space-y-1.5">
            <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[34px]">
              Profil &amp;{' '}
              <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
                konteks bisnis AI
              </span>
            </h1>
            <p className="text-sm text-ink-secondary">
              Jawaban di sini menjadi acuan seluruh agen AI saat mencari mitra, mengisi dokumen kerja sama, menyusun pesan penawaran, dan membalas chat. Seluruh data dapat diubah kembali di menu Workspace &amp; BYOK.
            </p>
          </div>

          <section aria-labelledby="onboarding-form-heading">
            <h2 id="onboarding-form-heading" className="sr-only">
              Formulir Konteks Bisnis AI
            </h2>
            <Card className="shadow-surface-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2.5">
                  <FeatureIcon name="feature-central-crm" size={22} />
                  <span>Konfigurasi Awal Perusahaan</span>
                </CardTitle>
                <CardDescription>
                  Lengkapi identitas dasar dan konteks bisnis agar hasil analisis AI akurat sesuai usaha Anda.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!workspaceId ? (
                  <div
                    role="alert"
                    className="space-y-3 rounded-xl border border-status-cautionBorder bg-status-cautionBg/60 p-4 text-sm text-status-cautionText"
                  >
                    <p>
                      Belum ada sesi workspace aktif. Masuk lewat 1-Click Judge Login atau akun Anda terlebih dahulu.
                    </p>
                    <Button asChild size="sm">
                      <Link to="/login">Buka Halaman Login</Link>
                    </Button>
                  </div>
                ) : isLoading && !workspace ? (
                  <div className="space-y-4" role="status" aria-label="Memuat profil workspace">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
                    {errorMessage ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <p className="min-w-0 break-words">{errorMessage}</p>
                      </div>
                    ) : null}

                    {/* Bagian 1: Identitas & Kontak */}
                    <div className="space-y-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">
                        1. Identitas &amp; Kontak Usaha
                      </p>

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

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                          <Label htmlFor="onb-contact-info">Kontak Resmi</Label>
                          <Input
                            id="onb-contact-info"
                            value={contactInfo}
                            onChange={(e) => setContactInfo(e.target.value)}
                            placeholder="0812-xxxx-xxxx | email@usaha.id"
                            required
                            disabled={isSaving}
                          />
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
                        </div>
                      </div>
                    </div>

                    <Separator />

                    {/* Bagian 2: Konteks Bisnis untuk Agen AI */}
                    <div className="space-y-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">
                        2. Konteks Bisnis untuk Agen AI
                      </p>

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
                                className={`min-h-[54px] cursor-pointer rounded-2xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                                  active
                                    ? 'border-primary bg-pastel-sage/60'
                                    : 'border-[rgba(55,53,47,0.1)] bg-white hover:bg-panel-muted'
                                }`}
                              >
                                <p className="text-xs font-semibold text-ink-primary">
                                  {option.label}
                                </p>
                                <p className="mt-0.5 text-[11px] text-ink-muted">{option.desc}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-summary">Ringkasan Usaha &amp; Produk/Jasa</Label>
                          <Textarea
                            id="onb-summary"
                            rows={3}
                            value={businessSummary}
                            onChange={(e) => setBusinessSummary(e.target.value)}
                            placeholder="Jelaskan produk/jasa yang dijalankan atau dibutuhkan bisnis Anda."
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-value">Keunggulan / Value Proposition</Label>
                          <Textarea
                            id="onb-value"
                            rows={3}
                            value={valueProposition}
                            onChange={(e) => setValueProposition(e.target.value)}
                            placeholder="Alasan mitra tertarik bekerja sama (izin lengkap, order rutin, SLA, dll.)."
                            disabled={isSaving}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-region">Wilayah Operasi &amp; Target Geografis</Label>
                          <Input
                            id="onb-region"
                            value={operatingRegion}
                            onChange={(e) => setOperatingRegion(e.target.value)}
                            placeholder="Contoh: Bandar Lampung dan Provinsi Lampung"
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="onb-budget">Estimasi Volume / Anggaran Kerja Sama</Label>
                          <Input
                            id="onb-budget"
                            value={budgetOrOrderRange}
                            onChange={(e) => setBudgetOrOrderRange(e.target.value)}
                            placeholder="Contoh: Rp 15-50 juta/bulan atau proyek Rp 5-15 juta"
                            disabled={isSaving}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="onb-criteria">Kriteria Mitra Ideal</Label>
                        <Textarea
                          id="onb-criteria"
                          rows={2}
                          value={idealPartnerCriteria}
                          onChange={(e) => setIdealPartnerCriteria(e.target.value)}
                          placeholder="Syarat utama mitra (mis. pabrik/PBF aktif, rating >= 4.0, pengiriman rutin)."
                          disabled={isSaving}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Gaya Bahasa Komunikasi Bawaan</Label>
                        <div className="flex flex-wrap gap-2">
                          {TONE_OPTIONS.map((option) => {
                            const active = communicationTone === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={active}
                                disabled={isSaving}
                                onClick={() => setCommunicationTone(option.id)}
                                className={`min-h-[40px] cursor-pointer rounded-full px-4 text-xs font-medium transition-colors sm:min-h-[34px] ${
                                  active
                                    ? 'bg-rail text-white'
                                    : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
                                }`}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="onb-fact-input">
                          Fakta &amp; Kebijakan Perusahaan (Acuan AI Dokumen &amp; Chat)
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
                            placeholder="Contoh: Jam operasional 08.00-21.00 WIB, izin SIA/SIPA aktif."
                            disabled={isSaving}
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={handleAddFact}
                            disabled={isSaving}
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Tambah</span>
                          </Button>
                        </div>

                        {knowledgeFacts.length > 0 ? (
                          <ul className="space-y-1.5 pt-1">
                            {knowledgeFacts.map((fact, index) => (
                              <li
                                key={`${fact}-${index}`}
                                className="flex items-center justify-between gap-2 rounded-xl bg-panel-muted px-3 py-2 text-xs text-ink-primary"
                              >
                                <span className="min-w-0 flex-1 break-words">{fact}</span>
                                <button
                                  type="button"
                                  aria-label={`Hapus fakta ${index + 1}`}
                                  onClick={() => handleRemoveFact(index)}
                                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white hover:text-status-dangerText"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                      <Button asChild variant="secondary" disabled={isSaving}>
                        <Link to="/dashboard">Lewati</Link>
                      </Button>
                      <Button type="submit" disabled={isSaving}>
                        {isSaving ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Menyimpan Konteks...</span>
                          </>
                        ) : (
                          <span>Simpan Konteks &amp; Masuk Dashboard</span>
                        )}
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          </section>
        </motion.div>
      </main>
    </div>
  );
}
