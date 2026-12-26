import {
  DEFAULT_DOCX_PLACEHOLDERS,
  DEFAULT_DOCX_TEMPLATE_FILE,
  GenerateProposalsResponseSchema,
  LeadListItemSchema,
  ProposalListItemSchema,
  detectPhoneType,
  type DocMode,
  type GenerateProposalsResponse,
  type LeadListItem,
  type OutreachChannel,
  type ProposalListItem,
} from '@temuinrekan/shared';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  Mail,
  MessageSquare,
  Sparkles,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { FeatureIcon, type FeatureIconName } from '@/components/brand';
import {
  DocumentModePicker,
  type DocumentModeValue,
} from '@/components/domain/DocumentModePicker';
import { SearchFeedbackDialog } from '@/components/domain/SearchFeedbackDialog';
import { DocModeBadge, LeadStatusBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, buildWorkspaceUrl, isApiClientError } from '@/lib/api';

const MODE_ICON: Record<DocMode, FeatureIconName> = {
  UPLOADED_PDF: 'doc-uploaded-pdf',
  FILLED_DOCX: 'doc-filled-docx',
  AI_PDF: 'doc-ai-pdf',
};

const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const ProposalsListResponseSchema = z.array(ProposalListItemSchema);
const LeadsListResponseSchema = z.array(LeadListItemSchema);

type ChannelPreset = 'WHATSAPP' | 'EMAIL' | 'BOTH';

const CHANNEL_MAP: Record<ChannelPreset, OutreachChannel[]> = {
  WHATSAPP: ['WHATSAPP'],
  EMAIL: ['EMAIL'],
  BOTH: ['WHATSAPP', 'EMAIL'],
};

function getLeadContactSummary(lead: LeadListItem) {
  const contact = lead.contact_info_json ?? {};
  const wa = typeof contact.whatsapp_number === 'string' ? contact.whatsapp_number : null;
  const phone = typeof contact.phone === 'string' ? contact.phone : null;
  const officePhone = typeof contact.office_phone === 'string' ? contact.office_phone : null;
  const email = typeof contact.email === 'string' ? contact.email : null;
  const phoneType = detectPhoneType(wa ?? phone ?? officePhone);

  return {
    phoneDisplay: wa ?? phone ?? officePhone,
    phoneType,
    hasEmail: Boolean(email && email.includes('@')),
    email,
  };
}

export function DocumentsLibraryPage() {
  const { workspaceId, refreshPendingCount } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState<'create' | 'library'>(
    tabParam === 'create' ? 'create' : 'library',
  );
  const [hasAutoPickedTab, setHasAutoPickedTab] = useState(tabParam !== null);

  // Studio (Phase 2) state
  const [shortlistedLeads, setShortlistedLeads] = useState<LeadListItem[]>([]);
  const [qualifiedLeads, setQualifiedLeads] = useState<LeadListItem[]>([]);
  const [includeQualified, setIncludeQualified] = useState<boolean>(false);
  const [isLoadingLeads, setIsLoadingLeads] = useState<boolean>(false);
  const [leadsError, setLeadsError] = useState<{ message: string; code?: string } | null>(null);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [channelPreset, setChannelPreset] = useState<ChannelPreset>('WHATSAPP');
  const [goalContext, setGoalContext] = useState<string>('');
  const [docPicker, setDocPicker] = useState<DocumentModeValue>({
    docMode: 'FILLED_DOCX',
    useDefaultTemplate: true,
    fileName: DEFAULT_DOCX_TEMPLATE_FILE,
    detectedPlaceholders: DEFAULT_DOCX_PLACEHOLDERS.map((key) => `{{${key}}}`),
    missingPlaceholdersWarning: false,
  });
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<{ message: string; code?: string } | null>(
    null,
  );
  const [lastResult, setLastResult] = useState<GenerateProposalsResponse | null>(null);

  // Arsip Dokumen state
  const [proposals, setProposals] = useState<ProposalListItem[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | DocMode>('ALL');
  const [isLoadingProposals, setIsLoadingProposals] = useState<boolean>(false);
  const [proposalsError, setProposalsError] = useState<{
    message: string;
    code?: string;
  } | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<string | null>(null);

  useEffect(() => {
    if (tabParam === 'create' || tabParam === 'library') {
      setActiveTab(tabParam);
      setHasAutoPickedTab(true);
    }
  }, [tabParam]);

  const loadProposals = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoadingProposals(true);
    setProposalsError(null);
    try {
      const query = modeFilter === 'ALL' ? '' : `?docMode=${encodeURIComponent(modeFilter)}`;
      const data = await apiFetch(`/api/proposals${query}`, {
        workspaceId,
        schema: ProposalsListResponseSchema,
      });
      setProposals(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setProposalsError({ message: err.message, code: err.code });
      } else {
        setProposalsError({ message: 'Gagal memuat daftar dokumen kerja sama.' });
      }
    } finally {
      setIsLoadingProposals(false);
    }
  }, [modeFilter, workspaceId]);

  const loadCandidateLeads = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoadingLeads(true);
    setLeadsError(null);
    try {
      const [shortlisted, qualified] = await Promise.all([
        apiFetch('/api/leads?status=SHORTLISTED', {
          workspaceId,
          schema: LeadsListResponseSchema,
        }),
        apiFetch('/api/leads?status=QUALIFIED', {
          workspaceId,
          schema: LeadsListResponseSchema,
        }),
      ]);
      setShortlistedLeads(shortlisted);
      setQualifiedLeads(qualified);
      if (!hasAutoPickedTab && shortlisted.length > 0) {
        setActiveTab('create');
        setHasAutoPickedTab(true);
      }
    } catch (err) {
      if (isApiClientError(err)) {
        setLeadsError({ message: err.message, code: err.code });
      } else {
        setLeadsError({ message: 'Gagal memuat daftar mitra pilihan manusia.' });
      }
    } finally {
      setIsLoadingLeads(false);
    }
  }, [hasAutoPickedTab, workspaceId]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals]);

  useEffect(() => {
    void loadCandidateLeads();
  }, [loadCandidateLeads]);

  const studioLeads = useMemo(() => {
    if (!includeQualified) return shortlistedLeads;
    const seen = new Set(shortlistedLeads.map((l) => l.id));
    return [...shortlistedLeads, ...qualifiedLeads.filter((l) => !seen.has(l.id))];
  }, [includeQualified, qualifiedLeads, shortlistedLeads]);

  const studioPagination = usePagination(studioLeads, 6);
  const archivePagination = usePagination(proposals, 9);

  useEffect(() => {
    setSelectedLeadIds((prev) => {
      const validPrev = prev.filter((id) => studioLeads.some((l) => l.id === id));
      if (validPrev.length > 0) return validPrev;
      return shortlistedLeads.map((l) => l.id);
    });
  }, [shortlistedLeads, studioLeads]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Document Studio & Arsip"
        subtitle="Masuk 1 klik untuk membuat dokumen kerja sama dari mitra pilihan manusia (PDF Jadi, Template .docx diisi AI, atau Proposal AI PDF) serta meninjau arsip dokumen."
        iconName="agent-document"
      />
    );
  }

  const handleTabChange = (nextTab: string) => {
    const resolved = nextTab === 'create' ? 'create' : 'library';
    setActiveTab(resolved);
    setSearchParams({ tab: resolved }, { replace: true });
  };

  const allLeadsSelected =
    studioLeads.length > 0 && selectedLeadIds.length === studioLeads.length;

  const toggleSelectAllLeads = () => {
    if (allLeadsSelected) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(studioLeads.map((l) => l.id));
    }
  };

  const toggleLead = (leadId: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId],
    );
  };

  const handleGenerate = async () => {
    if (selectedLeadIds.length === 0) {
      toast.error('Pilih minimal 1 mitra untuk dibuatkan dokumen kerja sama.');
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);
    setLastResult(null);

    try {
      const res = await apiFetch('/api/proposals/generate', {
        method: 'POST',
        workspaceId,
        body: {
          leadIds: selectedLeadIds,
          docMode: docPicker.docMode,
          uploadedDocId: docPicker.uploadedDocId ?? null,
          useDefaultTemplate: docPicker.useDefaultTemplate,
          channels: CHANNEL_MAP[channelPreset],
          goalContext: goalContext.trim() || undefined,
        },
        schema: GenerateProposalsResponseSchema,
      });

      setLastResult(res);
      await Promise.all([loadProposals(), loadCandidateLeads(), refreshPendingCount()]);

      if (res.generatedCount > 0) {
        toast.success(
          `${res.generatedCount} dokumen dan ${res.stagedOutreachCount} draf penawaran siap ditinjau di Batch Approval Gate.`,
        );
      } else {
        toast.error('Tidak ada dokumen yang berhasil dibuat. Periksa rincian error di bawah.');
      }
    } catch (err) {
      if (isApiClientError(err)) {
        setGenerateError({ message: err.message, code: err.code });
        toast.error(err.message);
      } else {
        setGenerateError({ message: 'Gagal menjalankan Document Studio AI.' });
        toast.error('Gagal menjalankan Document Studio AI.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="agent-document" framed size={22} />
          <div>
            <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
              Document Studio &amp; Library
            </h1>
            <p className="text-xs text-ink-muted">
              Tahap 2: susun dokumen personal berbasis hasil riset mitra dan Konteks Bisnis AI Anda.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm" className="min-h-[40px] rounded-full sm:min-h-[36px]">
            <Link to="/leads">Seleksi Mitra (CRM)</Link>
          </Button>
          <Button asChild size="sm" className="min-h-[40px] rounded-full px-4 sm:min-h-[36px]">
            <Link to="/approvals">
              <span>Batch Approval Gate</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full min-w-0">
        <TabsList>
          <TabsTrigger value="create">
            Buat Dokumen ({shortlistedLeads.length})
          </TabsTrigger>
          <TabsTrigger value="library">
            Arsip Dokumen ({proposals.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PHASE 2 DOCUMENT STUDIO */}
        <TabsContent value="create" className="space-y-5">
          {leadsError ? (
            <ErrorAlert
              title="Gagal memuat kandidat mitra"
              message={leadsError.message}
              code={leadsError.code}
              onRetry={() => void loadCandidateLeads()}
            />
          ) : null}

          {generateError ? (
            <ErrorAlert
              title="Pembuatan dokumen terhenti"
              message={generateError.message}
              code={generateError.code}
              onSwitchedToSystemAi={() => setGenerateError(null)}
            />
          ) : null}

          {lastResult ? (
            <div className="space-y-3 rounded-[22px] border border-primary/25 bg-pastel-sage/45 p-5 shadow-surface-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lastResult.generatedCount} Dokumen &amp; {lastResult.stagedOutreachCount} Draf Siap Ditinjau
                  </h2>
                </div>
                <Button asChild size="sm" className="min-h-[40px] rounded-full px-4 sm:min-h-[36px]">
                  <Link to="/approvals">
                    <span>Buka Batch Approval Gate</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {lastResult.results.map((row) => (
                  <div
                    key={row.leadId}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs shadow-surface-1"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-primary">{row.companyName}</p>
                      <p className="text-[11px] text-ink-muted">
                        {row.status === 'GENERATED'
                          ? `${row.outreachIds.length} draf masuk antrean Approval Gate`
                          : row.error ?? 'Gagal diproses'}
                      </p>
                    </div>
                    <Badge variant={row.status === 'GENERATED' ? 'pastelSage' : 'danger'}>
                      {row.status === 'GENERATED' ? 'Selesai' : 'Gagal'}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {isLoadingLeads ? (
            <LoadingSkeleton label="Memuat daftar mitra pilihan manusia..." variant="split" count={2} />
          ) : studioLeads.length === 0 ? (
            <EmptyState
              showIllustration
              title="Belum Ada Mitra Berstatus Shortlisted"
              description={
                qualifiedLeads.length > 0
                  ? `Saat ini ada ${qualifiedLeads.length} mitra lolos skor AI (QUALIFIED) yang belum di-shortlist. Anda dapat menampilkannya langsung di sini atau meninjau di Central CRM.`
                  : 'Jalankan pencarian di Command Center lalu pilih mitra yang ingin Anda lanjutkan ke tahap pembuatan dokumen.'
              }
              primaryAction={
                qualifiedLeads.length > 0
                  ? {
                      label: `Tampilkan ${qualifiedLeads.length} Mitra QUALIFIED`,
                      onClick: () => setIncludeQualified(true),
                    }
                  : { label: 'Buka Command Center', to: '/command-center' }
              }
              secondaryAction={{ label: 'Buka Central CRM', to: '/leads' }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Left: Shortlisted Partner Checklist */}
              <section className="min-w-0 space-y-3 xl:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-panel-muted px-4 py-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink-primary">
                    <Checkbox
                      checked={allLeadsSelected}
                      onCheckedChange={toggleSelectAllLeads}
                    />
                    <span>
                      Pilih Semua ({selectedLeadIds.length}/{studioLeads.length})
                    </span>
                  </label>

                  {qualifiedLeads.length > 0 ? (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] text-ink-secondary">
                      <Checkbox
                        checked={includeQualified}
                        onCheckedChange={(v) => setIncludeQualified(Boolean(v))}
                      />
                      <span>+ QUALIFIED ({qualifiedLeads.length})</span>
                    </label>
                  ) : null}
                </div>

                <div className="space-y-2.5">
                  {studioPagination.paginatedItems.map((lead) => {
                    const checked = selectedLeadIds.includes(lead.id);
                    const contact = getLeadContactSummary(lead);
                    return (
                      <div
                        key={lead.id}
                        className={`flex items-start gap-3 rounded-2xl border p-4 transition-all ${
                          checked
                            ? 'border-primary bg-pastel-sage/35 shadow-surface-1'
                            : 'border-[rgba(55,53,47,0.08)] bg-white hover:bg-panel-muted/60'
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleLead(lead.id)}
                          aria-label={`Pilih ${lead.company_name}`}
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => toggleLead(lead.id)}
                              className="truncate text-left text-sm font-semibold text-ink-primary cursor-pointer"
                            >
                              {lead.company_name}
                            </button>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setFeedbackTarget(lead.company_name)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-white hover:text-primary"
                                title="Beri feedback 1-10 bintang untuk AI"
                              >
                                <Star className="h-3 w-3" aria-hidden="true" />
                                <span>Feedback</span>
                              </button>
                              <span className="font-mono text-xs font-semibold text-primary">
                                {lead.qualification_score}/100
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-ink-muted">
                            {lead.category} | {lead.city}
                          </p>

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <LeadStatusBadge status={lead.status} />
                            {contact.phoneType === 'MOBILE_WA' ? (
                              <Badge variant="pastelSage" className="text-[11px]">
                                Siap WhatsApp
                              </Badge>
                            ) : contact.phoneType === 'LANDLINE' ? (
                              <Badge variant="pastelButter" className="text-[11px]">
                                Telepon Kabel
                              </Badge>
                            ) : (
                              <Badge variant="danger" className="text-[11px]">
                                Tanpa Nomor
                              </Badge>
                            )}
                            {contact.hasEmail ? (
                              <Badge variant="pastelSky" className="text-[11px]">
                                Email Ada
                              </Badge>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <PaginationBar
                    currentPage={studioPagination.currentPage}
                    totalPages={studioPagination.totalPages}
                    onPageChange={studioPagination.setCurrentPage}
                  />
                </div>
              </section>

              {/* Right: Document Mode + Channel + Generate */}
              <section className="min-w-0 space-y-5 rounded-[24px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6 xl:col-span-7">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-ink-primary">
                    1. Pilih Mode Dokumen Kerja Sama
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Mode Template .docx dan Proposal AI otomatis memanfaatkan Konteks Bisnis AI Anda pada Settings.
                  </p>
                </div>

                <DocumentModePicker value={docPicker} onChange={setDocPicker} />

                <div className="space-y-2 border-t border-[rgba(55,53,47,0.08)] pt-4">
                  <Label className="text-sm font-semibold text-ink-primary">
                    2. Kanal Draf Penawaran
                  </Label>
                  <div
                    className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                    role="group"
                    aria-label="Pilihan kanal penawaran"
                  >
                    {(
                      [
                        {
                          id: 'WHATSAPP',
                          label: 'WhatsApp',
                          sub: 'Ringkas <= 80 kata',
                          icon: 'wa',
                        },
                        {
                          id: 'EMAIL',
                          label: 'Email',
                          sub: 'Formal + Subjek',
                          icon: 'email',
                        },
                        {
                          id: 'BOTH',
                          label: 'WhatsApp + Email',
                          sub: '2 draf terpisah',
                          icon: 'both',
                        },
                      ] as const
                    ).map((option) => {
                      const active = channelPreset === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setChannelPreset(option.id)}
                          className={`flex min-h-[54px] cursor-pointer flex-col items-start justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                            active
                              ? 'border-primary bg-pastel-sage/55 text-ink-primary shadow-surface-1'
                              : 'border-[rgba(55,53,47,0.1)] bg-white text-ink-secondary hover:bg-panel-muted'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            {option.icon !== 'email' ? (
                              <MessageSquare className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            ) : null}
                            {option.icon !== 'wa' ? (
                              <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            ) : null}
                            <span>{option.label}</span>
                          </span>
                          <span className="mt-0.5 text-[11px] text-ink-muted">{option.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="studio-goal-context" className="text-xs font-medium">
                    Catatan Penawaran Tambahan (Opsional)
                  </Label>
                  <Textarea
                    id="studio-goal-context"
                    rows={2}
                    placeholder="Contoh: Fokuskan penawaran pada kontrak suplai rutin bulanan dengan termin 30 hari. (Kosongkan agar AI memakai Konteks Bisnis di Settings)"
                    value={goalContext}
                    onChange={(e) => setGoalContext(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(55,53,47,0.08)] pt-4">
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono font-semibold text-ink-primary">
                      {selectedLeadIds.length}
                    </span>{' '}
                    mitra x{' '}
                    <span className="font-mono font-semibold text-ink-primary">
                      {CHANNEL_MAP[channelPreset].length}
                    </span>{' '}
                    kanal ={' '}
                    <span className="font-mono font-semibold text-primary">
                      {selectedLeadIds.length * CHANNEL_MAP[channelPreset].length} draf
                    </span>{' '}
                    masuk Approval Gate.
                  </p>

                  <Button
                    type="button"
                    size="sm"
                    disabled={isGenerating || selectedLeadIds.length === 0}
                    onClick={() => void handleGenerate()}
                    className="min-h-[42px] rounded-full px-5 sm:min-h-[38px]"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Menyusun Dokumen &amp; Draf...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>Buat Dokumen &amp; Draf Penawaran</span>
                      </>
                    )}
                  </Button>
                </div>
              </section>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: ARSIP DOKUMEN */}
        <TabsContent value="library" className="space-y-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter mode dokumen">
            {(
              [
                { id: 'ALL', label: 'Semua Mode' },
                { id: 'FILLED_DOCX', label: 'AI Auto-Fill .docx' },
                { id: 'AI_PDF', label: 'AI Proposal PDF' },
                { id: 'UPLOADED_PDF', label: 'PDF Jadi' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={modeFilter === item.id}
                onClick={() => setModeFilter(item.id)}
                className={`min-h-[40px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors sm:min-h-[34px] ${
                  modeFilter === item.id
                    ? 'bg-rail text-white'
                    : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {proposalsError ? (
            <ErrorAlert
              title="Gagal memuat Arsip Dokumen"
              message={proposalsError.message}
              code={proposalsError.code}
              onRetry={() => void loadProposals()}
            />
          ) : null}

          {isLoadingProposals ? (
            <LoadingSkeleton label="Memuat dokumen kerja sama..." variant="cards" count={3} />
          ) : proposals.length === 0 ? (
            <EmptyState
              showIllustration
              title={
                modeFilter === 'ALL'
                  ? 'Belum Ada Dokumen Kerja Sama'
                  : 'Belum Ada Dokumen untuk Mode Ini'
              }
              description={
                modeFilter === 'ALL'
                  ? 'Pilih mitra pada tab Buat Dokumen untuk menyusun surat kerja sama atau proposal PDF secara otomatis.'
                  : 'Ubah filter ke Semua Mode atau buat dokumen baru melalui tab Buat Dokumen.'
              }
              primaryAction={{
                label: 'Buka Tab Buat Dokumen',
                onClick: () => handleTabChange('create'),
              }}
              secondaryAction={
                modeFilter !== 'ALL'
                  ? { label: 'Tampilkan Semua', onClick: () => setModeFilter('ALL') }
                  : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {archivePagination.paginatedItems.map((doc) => {
                  const downloadUrl = buildWorkspaceUrl(
                    `/api/proposals/${doc.id}/file`,
                    workspaceId,
                  );
                  const companyName = doc.lead?.company_name ?? 'Mitra B2B';
                  const variableCount = doc.template_variables_json
                    ? Object.keys(doc.template_variables_json).length
                    : 0;
                  const recommendedTier =
                    doc.structured_content_json &&
                    typeof doc.structured_content_json.recommended_tier === 'string'
                      ? doc.structured_content_json.recommended_tier
                      : null;

                  return (
                    <article
                      key={doc.id}
                      className="flex min-w-0 flex-col justify-between gap-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 transition-all hover:border-primary/30 hover:shadow-surface-2"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <FeatureIcon
                            name={MODE_ICON[doc.doc_mode]}
                            framed
                            size={24}
                            frameTone="sage"
                          />
                          <DocModeBadge mode={doc.doc_mode} />
                        </div>

                        <div className="space-y-1">
                          <h2 className="truncate text-base font-semibold text-ink-primary">
                            {companyName}
                          </h2>
                          <p
                            className="truncate font-mono text-xs text-ink-muted"
                            title={doc.file_name}
                          >
                            {doc.file_name}
                          </p>
                        </div>

                        <p className="font-mono text-[11px] text-ink-muted">
                          {dateFmt.format(new Date(doc.created_at))}
                          {doc.doc_mode === 'FILLED_DOCX'
                            ? ` | ${variableCount} variabel terisi AI`
                            : doc.doc_mode === 'AI_PDF' && recommendedTier
                              ? ` | Rekomendasi ${recommendedTier}`
                              : ' | Tier 0'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          asChild
                          size="sm"
                          className="min-h-[40px] flex-1 rounded-full sm:min-h-[36px]"
                        >
                          <Link to={`/documents/${doc.id}`}>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pratinjau</span>
                          </Link>
                        </Button>
                        <Button
                          asChild
                          variant="secondary"
                          size="sm"
                          className="min-h-[40px] min-w-[40px] rounded-full sm:min-h-[36px] sm:min-w-[36px]"
                        >
                          <a
                            href={downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Unduh ${doc.file_name}`}
                            title={`Unduh ${doc.file_name}`}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <PaginationBar
                currentPage={archivePagination.currentPage}
                totalPages={archivePagination.totalPages}
                onPageChange={archivePagination.setCurrentPage}
              />
            </div>
          )}
        </TabsContent>
      </Tabs>

      <SearchFeedbackDialog
        open={feedbackTarget !== null}
        onOpenChange={(open) => {
          if (!open) setFeedbackTarget(null);
        }}
        companyName={feedbackTarget ?? ''}
      />
    </div>
  );
}
