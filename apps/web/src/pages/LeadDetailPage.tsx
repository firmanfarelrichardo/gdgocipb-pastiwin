import {
  AiProposalContentSchema,
  LeadDetailResponseSchema,
  PartnerAuditSchema,
  WorkspaceSettingsResponseSchema,
  detectPhoneType,
  type LeadDetailResponse,
  type LeadStatus,
  type SearchFeedbackMemory,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { SearchFeedbackDialog } from '@/components/domain/SearchFeedbackDialog';
import {
  ApprovalStatusBadge,
  DataSourceBadge,
  DocModeBadge,
  LeadStatusBadge,
} from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, buildWorkspaceUrl, isApiClientError } from '@/lib/api';

interface CriterionRow {
  criterion_id: string;
  criterion_name: string;
  max_weight: number;
  awarded_score: number;
  evidence: string;
}

const PIPELINE_STAGES: Array<{ id: LeadStatus; label: string; shortLabel: string }> = [
  { id: 'NEW', label: 'Ditemukan', shortLabel: 'Baru' },
  { id: 'QUALIFIED', label: 'Lolos Audit', shortLabel: 'Lolos' },
  { id: 'SHORTLISTED', label: 'Dipilih', shortLabel: 'Dipilih' },
  { id: 'DOC_READY', label: 'Dokumen Siap', shortLabel: 'Dokumen' },
  { id: 'CONTACTED', label: 'Dihubungi', shortLabel: 'Kontak' },
];

const DATA_SOURCE_LABEL: Record<string, string> = {
  GOOGLE_PLACES: 'Google Places',
  SIMULATED_FALLBACK: 'Direktori Demo',
  CUSTOM_INPUT: 'Input Kustom',
};

const STAGE_ORDER: Record<LeadStatus, number> = {
  NEW: 0,
  QUALIFIED: 1,
  SHORTLISTED: 2,
  DOC_READY: 3,
  CONTACTED: 4,
  DISQUALIFIED: -1,
  REJECTED_BY_USER: -1,
  FAILED: -1,
};

const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function getInitials(name: string): string {
  const words = name
    .replace(/^(PT|CV|UD|RS|Klinik)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'MR';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

function buildWaUrl(phone: string | null, text?: string): string | null {
  if (!phone || detectPhoneType(phone) !== 'MOBILE_WA') return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0062')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  if (digits.length < 9 || digits.length > 15) return null;
  const query = text ? `?text=${encodeURIComponent(text.slice(0, 1200))}` : '';
  return `https://wa.me/${digits}${query}`;
}

function buildGmailUrl(email: string | null, subject?: string | null, body?: string): string | null {
  if (!email || !email.includes('@')) return null;
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: email.trim(),
    ...(subject ? { su: subject.slice(0, 180) } : {}),
    ...(body ? { body: body.slice(0, 1500) } : {}),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function extractStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

function extractReviews(rawPlaceData: Record<string, unknown>): Array<{
  text: string;
  rating: number | null;
  author: string | null;
}> {
  const raw = rawPlaceData.reviews;
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 5)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const text =
        typeof rec.text === 'string'
          ? rec.text
          : rec.text && typeof rec.text === 'object' && 'text' in rec.text
            ? String((rec.text as { text?: unknown }).text ?? '')
            : '';
      if (!text.trim()) return null;
      const rating = typeof rec.rating === 'number' ? rec.rating : null;
      const author = typeof rec.author === 'string' ? rec.author : null;
      return { text: text.trim(), rating, author };
    })
    .filter((v): v is { text: string; rating: number | null; author: string | null } => v !== null);
}

type DetailTab = 'fit' | 'documents' | 'outreach' | 'reviews';

export function LeadDetailPage() {
  const { id } = useParams();
  const { workspaceId, workspace, refreshWorkspace } = useWorkspace();

  const [detail, setDetail] = useState<LeadDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('fit');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [inlineRating, setInlineRating] = useState<number>(8);
  const [inlineNote, setInlineNote] = useState<string>('');
  const [isSavingInlineFeedback, setIsSavingInlineFeedback] = useState(false);

  const loadLead = useCallback(async () => {
    if (!workspaceId || !id) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await apiFetch(`/api/leads/${id}`, {
        workspaceId,
        schema: LeadDetailResponseSchema,
      });
      setDetail(response);
    } catch (err) {
      if (isApiClientError(err)) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memuat detail mitra.');
      }
      setDetail(null);
    } finally {
      setIsLoading(false);
    }
  }, [id, workspaceId]);

  useEffect(() => {
    void loadLead();
  }, [loadLead]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Detail Mitra & Analisis Kerja Sama"
        subtitle="Masuk untuk melihat analisis masalah-solusi, tahapan kerja sama, bukti penilaian, dan riwayat dokumen mitra."
        iconName="feature-central-crm"
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-w-0 space-y-5">
        <Skeleton className="h-44 w-full rounded-2xl bg-[#E9EFE8]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl bg-[#E9EFE8] lg:col-span-8" />
          <Skeleton className="h-80 rounded-2xl bg-[#E9EFE8] lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (errorMessage || !detail) {
    return (
      <div className="min-w-0 space-y-4">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/50 p-5 text-sm text-status-dangerText"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage ?? 'Mitra tidak ditemukan pada workspace aktif.'}</span>
          </span>
          <Button asChild variant="secondary" size="sm" className="rounded-full">
            <Link to="/leads">Kembali ke Central CRM</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { lead, scoreThreshold, proposals, outreach_queue } = detail;
  const linkedProposal = proposals[0] ?? null;
  const linkedOutreach = outreach_queue[0] ?? null;
  const senderName = workspace?.business_name ?? 'Perusahaan Anda';
  const senderCtx = workspace?.business_context_json;

  // Contact extraction
  const contact = lead.contact_info_json ?? {};
  const waNumber =
    typeof contact.whatsapp_number === 'string' && contact.whatsapp_number.trim()
      ? contact.whatsapp_number.trim()
      : null;
  const phone =
    typeof contact.phone === 'string' && contact.phone.trim() ? contact.phone.trim() : null;
  const officePhone =
    typeof contact.office_phone === 'string' && contact.office_phone.trim()
      ? contact.office_phone.trim()
      : null;
  const preferredPhone = waNumber ?? phone ?? officePhone;
  const phoneType = detectPhoneType(preferredPhone);
  const email =
    typeof contact.email === 'string' && contact.email.trim() ? contact.email.trim() : null;
  const picName =
    typeof contact.pic_name === 'string' && contact.pic_name.trim()
      ? contact.pic_name.trim()
      : null;
  const website =
    typeof contact.website === 'string' && contact.website.trim() ? contact.website.trim() : null;

  const waHref = buildWaUrl(preferredPhone);
  const gmailHref = buildGmailUrl(
    email,
    `Penawaran Kerja Sama B2B - ${senderName} untuk ${lead.company_name}`,
  );

  // Public metadata
  const businessStatus =
    typeof lead.raw_place_data_json?.businessStatus === 'string'
      ? lead.raw_place_data_json.businessStatus
      : 'OPERATIONAL';
  const rating =
    typeof lead.raw_place_data_json?.rating === 'number' ? lead.raw_place_data_json.rating : null;
  const reviewCount =
    typeof lead.raw_place_data_json?.userRatingCount === 'number'
      ? lead.raw_place_data_json.userRatingCount
      : 0;
  const reviews = extractReviews(lead.raw_place_data_json);

  // Audit + Problem-Solution Fit extraction
  const parsedAudit = PartnerAuditSchema.safeParse(lead.rubric_evaluation_json);
  const rawEval = lead.rubric_evaluation_json ?? {};
  const criteriaScores: CriterionRow[] = parsedAudit.success
    ? parsedAudit.data.criteria_scores
    : Array.isArray(rawEval.criteria_scores)
      ? (rawEval.criteria_scores as CriterionRow[])
      : [];

  const passedHardFilters = parsedAudit.success
    ? parsedAudit.data.passed_hard_filters
    : rawEval.passed_hard_filters !== false;
  const failedFilterReason = parsedAudit.success
    ? parsedAudit.data.failed_filter_reason
    : typeof rawEval.failed_filter_reason === 'string'
      ? rawEval.failed_filter_reason
      : null;
  const executiveSummary = parsedAudit.success
    ? parsedAudit.data.executive_summary
    : typeof rawEval.executive_summary === 'string'
      ? rawEval.executive_summary
      : null;
  const recommendedAngle = parsedAudit.success
    ? parsedAudit.data.recommended_angle
    : typeof rawEval.recommended_angle === 'string'
      ? rawEval.recommended_angle
      : null;

  // Extract Problem -> Solution -> Mutual Value from audit OR linked AI proposal OR workspace context
  const parsedProposalContent =
    linkedProposal?.structured_content_json
      ? AiProposalContentSchema.safeParse(linkedProposal.structured_content_json)
      : null;
  const proposalContent = parsedProposalContent?.success ? parsedProposalContent.data : null;

  const evalProblems = extractStringArray(rawEval.identified_problems);
  const evalSolutions = extractStringArray(rawEval.our_solutions);
  const evalCollabValue =
    typeof rawEval.collaboration_value === 'string' && rawEval.collaboration_value.trim()
      ? rawEval.collaboration_value.trim()
      : null;

  const identifiedProblems: string[] =
    evalProblems.length > 0
      ? evalProblems
      : proposalContent?.identified_gaps && proposalContent.identified_gaps.length > 0
        ? proposalContent.identified_gaps
        : [
            phoneType === 'LANDLINE'
              ? `Koordinasi pemesanan atau kemitraan masih bertumpu pada telepon kantor (${preferredPhone}) tanpa kanal WhatsApp langsung.`
              : !website
                ? `${lead.company_name} belum memiliki situs web resmi sehingga informasi layanan dan kanal penawaran B2B masih terbatas.`
                : `${lead.company_name} (${lead.category}) di ${lead.city} membutuhkan mitra kerja sama lokal yang terpercaya dengan alur operasional terstruktur.`,
            senderCtx?.business_role === 'SELLER'
              ? `Membutuhkan dukungan layanan ${workspace?.business_type ?? 'profesional'} untuk mempercepat efisiensi operasional dan pertumbuhan pelanggan.`
              : `Membutuhkan mitra pelanggan B2B berizin lengkap dengan permintaan teratur di wilayah ${lead.city}.`,
          ];

  const ourSolutions: string[] =
    evalSolutions.length > 0
      ? evalSolutions
      : proposalContent?.proposed_solutions && proposalContent.proposed_solutions.length > 0
        ? proposalContent.proposed_solutions
        : [
            ...(senderCtx?.value_proposition ? [senderCtx.value_proposition] : []),
            ...(recommendedAngle ? [recommendedAngle] : []),
            ...(senderCtx?.budget_or_order_range
              ? [`Skema kerja sama jelas dengan estimasi volume/anggaran ${senderCtx.budget_or_order_range}.`]
              : []),
          ];

  const collaborationValue =
    evalCollabValue ??
    recommendedAngle ??
    `Kolaborasi antara ${senderName} dan ${lead.company_name} menghadirkan sinergi bisnis yang terukur di wilayah ${lead.city}.`;

  // Existing user feedback check (1x lock)
  const feedbackMemories = senderCtx?.search_feedback_memories ?? [];
  const existingFeedback = feedbackMemories.find(
    (item) =>
      (item.lead_id && item.lead_id === lead.id) ||
      item.company_name.trim().toLowerCase() === lead.company_name.trim().toLowerCase(),
  );

  const handleSaveInlineFeedback = async () => {
    if (!workspaceId || existingFeedback) return;
    const trimmed = inlineNote.trim();
    if (trimmed.length < 3) {
      toast.error('Tuliskan catatan feedback minimal 3 karakter untuk AI.');
      return;
    }

    setIsSavingInlineFeedback(true);
    try {
      const newEntry: SearchFeedbackMemory = {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `fb-${Date.now()}`,
        lead_id: lead.id,
        company_name: lead.company_name,
        rating: inlineRating,
        note: trimmed,
        created_at: new Date().toISOString(),
      };
      const nextList = [newEntry, ...feedbackMemories].slice(0, 50);
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_context_json: {
            search_feedback_memories: nextList,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      await refreshWorkspace();
      setInlineNote('');
      toast.success('Feedback tersimpan ke Memori AI.');
    } catch (err) {
      toast.error(isApiClientError(err) ? err.message : 'Gagal menyimpan feedback.');
    } finally {
      setIsSavingInlineFeedback(false);
    }
  };

  // Lifecycle stage resolution
  const activeStageIndex = STAGE_ORDER[lead.status] ?? -1;
  const isTerminalNegative =
    lead.status === 'DISQUALIFIED' ||
    lead.status === 'REJECTED_BY_USER' ||
    lead.status === 'FAILED';

  const tabs: Array<{ id: DetailTab; label: string; count?: number }> = [
    { id: 'fit', label: 'Masalah & Solusi' },
    { id: 'documents', label: 'Dokumen', count: proposals.length },
    { id: 'outreach', label: 'Riwayat Penawaran', count: outreach_queue.length },
    ...(reviews.length > 0 ? [{ id: 'reviews' as const, label: 'Ulasan', count: reviews.length }] : []),
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali ke Central CRM</span>
        </Link>

        {lead.last_run_id ? (
          <Link
            to={`/runs/${lead.last_run_id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-primary"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lihat Run Trace</span>
          </Link>
        ) : null}
      </div>

      {/* TOP SUMMARY HEADER CARD (Referensi CRM Enterprise: Avatar + Metadata Grid + Chevron Lifecycle Stage) */}
      <section className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6">
        {/* Row 1: Identity + Quick Action Icon Buttons */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pastel-sage font-serif text-base font-semibold text-rail">
              {getInitials(lead.company_name)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-serif text-xl font-medium tracking-[-0.015em] text-ink-primary sm:text-2xl">
                  {lead.company_name}
                </h1>
                <LeadStatusBadge status={lead.status} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                  <span>{lead.city}</span>
                </span>
                {preferredPhone ? (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                    <span>{preferredPhone}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Quick Action Icon Buttons (referensi pojok kanan atas) */}
          <div className="flex flex-wrap items-center gap-2">
            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                title="Buka WhatsApp"
                aria-label="Buka WhatsApp"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(55,53,47,0.12)] bg-white text-primary transition-colors hover:border-primary hover:bg-pastel-sage/50"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}

            {gmailHref ? (
              <a
                href={gmailHref}
                target="_blank"
                rel="noreferrer"
                title="Kirim Gmail"
                aria-label="Kirim Gmail"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(55,53,47,0.12)] bg-white text-primary transition-colors hover:border-primary hover:bg-pastel-sage/50"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}

            {website ? (
              <a
                href={website}
                target="_blank"
                rel="noreferrer"
                title="Kunjungi Website"
                aria-label="Kunjungi Website"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(55,53,47,0.12)] bg-white text-ink-secondary transition-colors hover:border-primary hover:text-primary"
              >
                <Globe className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}

            {existingFeedback ? (
              <span
                title="Sudah diberi feedback. Hapus di Settings jika ingin menilai ulang."
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[rgba(55,53,47,0.1)] bg-panel-muted px-3 font-mono text-xs font-medium text-ink-secondary"
              >
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span>{existingFeedback.rating}/10</span>
              </span>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFeedbackOpen(true)}
                className="h-9 rounded-full px-3.5 text-xs"
              >
                <Star className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Beri Feedback</span>
              </Button>
            )}
          </div>
        </div>

        {/* Row 2: Horizontal Metadata Strip (responsive 2 col HP -> 6 col laptop) */}
        <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3.5 border-y border-[rgba(55,53,47,0.08)] py-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">Kategori</dt>
            <dd className="mt-0.5 truncate font-medium text-ink-primary" title={lead.category}>
              {lead.category}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">PIC Mitra</dt>
            <dd className="mt-0.5 truncate font-medium text-ink-primary">
              {picName ?? 'Belum diisi'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">Email</dt>
            <dd className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-ink-primary">
              {email ?? 'Belum ada'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">Tipe Kontak</dt>
            <dd className="mt-0.5 font-medium text-ink-primary">
              {phoneType === 'MOBILE_WA'
                ? 'Siap WhatsApp'
                : phoneType === 'LANDLINE'
                  ? 'Telepon Kabel'
                  : 'Tanpa Nomor'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">Rating Publik</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-mono font-medium text-ink-primary">
              {rating !== null ? (
                <>
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                  <span>
                    {rating.toFixed(1).replace('.', ',')} ({reviewCount})
                  </span>
                </>
              ) : (
                '-'
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[11px] text-ink-muted">Skor Kelayakan</dt>
            <dd className="mt-0.5 font-mono font-semibold text-primary">
              {lead.qualification_score}/100{' '}
              <span className="font-normal text-ink-muted">(min. {scoreThreshold})</span>
            </dd>
          </div>
        </dl>

        {/* Row 3: Lifecycle Stage Compact Pipeline (muat 1 baris tanpa geser di HP maupun laptop) */}
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink-secondary">Tahapan Kerja Sama</span>
            <span className="text-[11px] text-ink-muted">
              Sumber:{' '}
              <strong className="font-medium text-ink-primary">
                {DATA_SOURCE_LABEL[lead.data_source] ?? lead.data_source}
              </strong>
            </span>
          </div>

          <ol
            className={`grid gap-1 sm:gap-1.5 ${
              isTerminalNegative ? 'grid-cols-6' : 'grid-cols-5'
            }`}
          >
            {PIPELINE_STAGES.map((stage, idx) => {
              const isDone = !isTerminalNegative && activeStageIndex > idx;
              const isCurrent = !isTerminalNegative && activeStageIndex === idx;
              return (
                <li key={stage.id} className="min-w-0">
                  <div
                    className={`flex h-7 items-center justify-center gap-1 rounded-md px-1 text-[10px] font-medium transition-colors sm:h-8 sm:rounded-lg sm:px-2 sm:text-xs ${
                      isCurrent
                        ? 'bg-primary text-white shadow-surface-1'
                        : isDone
                          ? 'bg-pastel-sage text-primary-hover'
                          : 'bg-panel-muted text-ink-muted'
                    }`}
                  >
                    {isDone || isCurrent ? (
                      <Check
                        className="hidden h-3 w-3 shrink-0 sm:block"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="truncate sm:hidden">{stage.shortLabel}</span>
                    <span className="hidden truncate sm:inline">{stage.label}</span>
                  </div>
                </li>
              );
            })}

            {isTerminalNegative ? (
              <li className="min-w-0">
                <div className="flex h-7 items-center justify-center gap-1 rounded-md bg-status-dangerBg px-1 text-[10px] font-semibold text-status-dangerText sm:h-8 sm:rounded-lg sm:px-2 sm:text-xs">
                  <AlertTriangle
                    className="hidden h-3 w-3 shrink-0 sm:block"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {lead.status === 'DISQUALIFIED'
                      ? 'Gugur'
                      : lead.status === 'REJECTED_BY_USER'
                        ? 'Abaikan'
                        : 'Gagal'}
                  </span>
                </div>
              </li>
            ) : null}
          </ol>
        </div>
      </section>

      {!passedHardFilters && failedFilterReason ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/60 p-4 text-sm text-status-dangerText"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{failedFilterReason}</span>
        </div>
      ) : null}

      {/* MAIN 2-COLUMN WORKSPACE (Flat Clean White Panels, no nested containers) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8/12): Underline Tabbed Content */}
        <section className="min-w-0 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white shadow-surface-1 lg:col-span-8">
          {/* Underline Tab Bar (referensi Foto 1) */}
          <div
            role="tablist"
            aria-label="Bagian detail mitra"
            className="flex items-center gap-1 overflow-x-auto border-b border-[rgba(55,53,47,0.08)] px-4 sm:px-6"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 py-3.5 text-xs font-medium transition-colors sm:text-sm ${
                    active
                      ? 'border-primary text-primary font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                        active
                          ? 'bg-pastel-sage text-primary-hover'
                          : 'bg-panel-muted text-ink-muted'
                      }`}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6">
            {/* TAB 1: MASALAH & SOLUSI + BUKTI PENILAIAN */}
            {activeTab === 'fit' ? (
              <div className="space-y-7">
                {/* A. Masalah di Mitra -> Solusi dari Bisnis Kita */}
                <div className="space-y-3">
                  <div>
                    <h2 className="text-base font-semibold text-ink-primary">
                      Masalah Mitra &amp; Solusi dari {senderName}
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Ringkasan kebutuhan operasional {lead.company_name} dan bagaimana layanan/usaha Anda menjadi solusi kerja samanya.
                    </p>
                  </div>

                  {/* Flat 2-column comparison table (clean hairline, NO nested rounded boxes) */}
                  <div className="grid grid-cols-1 divide-y divide-[rgba(55,53,47,0.08)] overflow-hidden rounded-xl border border-[rgba(55,53,47,0.1)] md:grid-cols-2 md:divide-x md:divide-y-0">
                    <div className="p-4 sm:p-5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        Masalah / Kebutuhan di Mitra
                      </p>
                      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-primary">
                        {identifiedProblems.map((prob, idx) => (
                          <li key={`prob-${idx}`} className="flex items-start gap-2.5">
                            <span className="mt-0.5 font-mono text-xs font-semibold text-ink-muted">
                              0{idx + 1}
                            </span>
                            <span>{prob}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-pastel-sage/20 p-4 sm:p-5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Solusi dari {senderName}
                      </p>
                      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-primary">
                        {ourSolutions.map((sol, idx) => (
                          <li key={`sol-${idx}`} className="flex items-start gap-2.5">
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span>{sol}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Editorial Value Bridge (clean left accent bar, NO card-in-card) */}
                  <div className="border-l-2 border-primary pl-4 py-1">
                    <p className="text-xs font-semibold text-primary">
                      Mengapa Kerja Sama Ini Saling Menguntungkan
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                      {collaborationValue}
                    </p>
                    {executiveSummary ? (
                      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                        {executiveSummary}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* B. Rincian Kriteria Penilaian (Flat Divider List) */}
                <div className="space-y-3 border-t border-[rgba(55,53,47,0.08)] pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-ink-primary">
                      Rincian Skor &amp; Bukti Penilaian
                    </h2>
                    <span className="font-mono text-xs text-ink-muted">
                      Total {lead.qualification_score}/100 (Ambang &gt;= {scoreThreshold})
                    </span>
                  </div>

                  {criteriaScores.length > 0 ? (
                    <ul className="divide-y divide-[rgba(55,53,47,0.08)]">
                      {criteriaScores.map((item) => {
                        const pct =
                          item.max_weight > 0
                            ? Math.min(100, Math.round((item.awarded_score / item.max_weight) * 100))
                            : 0;
                        return (
                          <li key={item.criterion_id} className="space-y-2 py-3.5 first:pt-1 last:pb-0">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-sm font-medium text-ink-primary">
                                {item.criterion_name}
                              </span>
                              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-primary">
                                {item.awarded_score}/{item.max_weight} pts
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="text-xs leading-relaxed text-ink-secondary">
                              {item.evidence}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-muted">
                      Rincian kriteria belum tersedia untuk entri ini.
                    </p>
                  )}
                </div>
              </div>
            ) : null}

            {/* TAB 2: DOKUMEN & PROPOSAL */}
            {activeTab === 'documents' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink-primary">
                    Dokumen Kerja Sama ({proposals.length})
                  </h2>
                  <Button asChild size="sm" variant="secondary" className="rounded-full">
                    <Link to="/documents?tab=create">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buat Dokumen Baru</span>
                    </Link>
                  </Button>
                </div>

                {proposals.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[rgba(55,53,47,0.14)] px-5 py-10 text-center text-sm text-ink-muted">
                    Belum ada dokumen yang dibuat untuk mitra ini. Buka Document Studio untuk menyusun PDF Jadi, Template .docx, atau Proposal AI.
                  </div>
                ) : (
                  <ul className="divide-y divide-[rgba(55,53,47,0.08)]">
                    {proposals.map((prop) => {
                      const downloadUrl = buildWorkspaceUrl(
                        `/api/proposals/${prop.id}/file`,
                        workspaceId,
                      );
                      return (
                        <li
                          key={prop.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-1 last:pb-0"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                              <DocModeBadge mode={prop.doc_mode} />
                              <span className="font-mono text-xs text-ink-muted">
                                {dateFmt.format(new Date(prop.created_at))}
                              </span>
                            </div>
                            <p className="truncate font-mono text-xs text-ink-secondary">
                              {prop.file_url}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button asChild size="sm" variant="secondary" className="rounded-full">
                              <Link to={`/documents/${prop.id}`}>Pratinjau</Link>
                            </Button>
                            <Button asChild size="sm" variant="ghost" className="rounded-full">
                              <a href={downloadUrl} target="_blank" rel="noreferrer">
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Unduh</span>
                              </a>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}

            {/* TAB 3: RIWAYAT PENAWARAN */}
            {activeTab === 'outreach' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink-primary">
                    Riwayat Draf &amp; Pengiriman ({outreach_queue.length})
                  </h2>
                  <Button asChild size="sm" variant="secondary" className="rounded-full">
                    <Link to="/approvals">Buka Approval Gate</Link>
                  </Button>
                </div>

                {outreach_queue.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[rgba(55,53,47,0.14)] px-5 py-10 text-center text-sm text-ink-muted">
                    Belum ada draf penawaran untuk mitra ini.
                  </div>
                ) : (
                  <ul className="divide-y divide-[rgba(55,53,47,0.08)]">
                    {outreach_queue.map((item) => (
                      <li key={item.id} className="space-y-2.5 py-4 first:pt-1 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={item.channel === 'WHATSAPP' ? 'pastelSage' : 'pastelSky'}
                              className="text-[11px]"
                            >
                              {item.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
                            </Badge>
                            <ApprovalStatusBadge status={item.approval_status} />
                            {item.sent_at ? (
                              <span className="font-mono text-[11px] text-ink-muted">
                                {dateFmt.format(new Date(item.sent_at))}
                              </span>
                            ) : null}
                          </div>
                          <Link
                            to={item.approval_status === 'PENDING_APPROVAL' ? '/approvals' : '/inbox'}
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <span>
                              {item.approval_status === 'PENDING_APPROVAL'
                                ? 'Tinjau Draf'
                                : 'Lihat di Inbox'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>

                        {item.subject ? (
                          <p className="text-sm font-medium text-ink-primary">{item.subject}</p>
                        ) : null}
                        <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                          {item.draft_message}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            {/* TAB 4: ULASAN PUBLIK */}
            {activeTab === 'reviews' ? (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-ink-primary">
                  Cuplikan Ulasan Publik ({reviews.length})
                </h2>
                <ul className="divide-y divide-[rgba(55,53,47,0.08)]">
                  {reviews.map((review, index) => (
                    <li key={`${review.author ?? 'review'}-${index}`} className="py-3.5 first:pt-1">
                      <p className="text-sm leading-relaxed text-ink-primary">
                        &ldquo;{review.text}&rdquo;
                      </p>
                      <p className="mt-1 font-mono text-xs text-ink-muted">
                        {review.author ?? 'Pengulas'}
                        {review.rating !== null ? ` | ${review.rating}/5` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </section>

        {/* RIGHT COLUMN (4/12): Flat Independent White Cards (2x2 kompak di HP/tablet, 1 kolom di laptop) */}
        <aside className="min-w-0 lg:col-span-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
            {/* Card 1: Aksi Kerja Sama */}
            <div className="col-span-2 space-y-3 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 shadow-surface-1 sm:p-5 lg:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-primary">Aksi Kerja Sama</h2>
                {linkedOutreach ? (
                  <ApprovalStatusBadge status={linkedOutreach.approval_status} />
                ) : null}
              </div>

              <div className="space-y-2">
                {linkedOutreach?.approval_status === 'PENDING_APPROVAL' ? (
                  <Button asChild size="sm" className="min-h-[40px] w-full rounded-full">
                    <Link to="/approvals">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Tinjau di Batch Approval Gate</span>
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" className="min-h-[40px] w-full rounded-full">
                    <Link to="/documents?tab=create">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Buat Dokumen &amp; Penawaran</span>
                    </Link>
                  </Button>
                )}

                {linkedProposal ? (
                  <div className="flex gap-2">
                    <Button asChild variant="secondary" size="sm" className="flex-1 rounded-full">
                      <Link to={`/documents/${linkedProposal.id}`}>Pratinjau Dokumen</Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm" className="rounded-full px-3">
                      <a
                        href={buildWorkspaceUrl(`/api/proposals/${linkedProposal.id}/file`, workspaceId)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Unduh dokumen"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Card 2: Kontak & Alamat (sebelahan dengan Ringkasan di HP) */}
            <div className="min-w-0 space-y-2.5 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3.5 shadow-surface-1 sm:p-5">
              <h2 className="text-xs font-semibold text-ink-primary sm:text-sm">
                Kontak &amp; Alamat
              </h2>

              <dl className="space-y-2 text-[11px] sm:text-xs">
                <div className="flex items-start gap-2 text-ink-secondary">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <dd className="min-w-0 break-words leading-snug">{lead.address ?? lead.city}</dd>
                </div>

                <div className="flex items-start gap-2 text-ink-secondary">
                  <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <dd className="min-w-0 space-y-0.5">
                    <p className="truncate font-mono text-ink-primary">
                      {preferredPhone ?? 'Belum ada'}
                    </p>
                    {phoneType === 'LANDLINE' ? (
                      <p className="text-[10.5px] leading-tight text-[#8A5A00]">
                        Telepon kabel (bukan WA)
                      </p>
                    ) : null}
                  </dd>
                </div>

                <div className="flex items-center gap-2 text-ink-secondary">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <dd className="min-w-0 truncate font-mono text-ink-primary">
                    {email ?? 'Belum ada'}
                  </dd>
                </div>

                <div className="flex items-center gap-2 text-ink-secondary">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <dd className="min-w-0 truncate">
                    {website ? (
                      <a
                        href={website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1 font-mono text-primary hover:underline"
                      >
                        <span className="truncate">{website.replace(/^https?:\/\//, '')}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-ink-muted">Tanpa website</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Card 3: Ringkasan Data Mitra (sebelahan dengan Kontak di HP) */}
            <div className="min-w-0 space-y-2.5 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3.5 shadow-surface-1 sm:p-5">
              <h2 className="text-xs font-semibold text-ink-primary sm:text-sm">
                Ringkasan Data
              </h2>
              <dl className="divide-y divide-[rgba(55,53,47,0.06)] text-[11px] sm:text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1 py-1.5 first:pt-0">
                  <dt className="text-ink-muted">Status</dt>
                  <dd className="font-mono font-medium text-ink-primary">{businessStatus}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 py-1.5">
                  <dt className="text-ink-muted">Sumber</dt>
                  <dd>
                    <DataSourceBadge source={lead.data_source} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-1 py-1.5">
                  <dt className="text-ink-muted">Dokumen</dt>
                  <dd className="font-mono font-medium text-ink-primary">{proposals.length}</dd>
                </div>
                <div className="flex items-center justify-between gap-1 py-1.5 last:pb-0">
                  <dt className="text-ink-muted">Penawaran</dt>
                  <dd className="font-mono font-medium text-ink-primary">
                    {outreach_queue.length}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Card 4: Feedback Rekomendasi AI langsung di halaman Detail */}
            <div className="col-span-2 space-y-3 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 shadow-surface-1 sm:p-5 lg:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink-primary">
                  Feedback Rekomendasi AI
                </h2>
                {existingFeedback ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-pastel-sage px-2.5 py-0.5 font-mono text-xs font-semibold text-primary-hover">
                    <Star
                      className="h-3 w-3 fill-amber-400 text-amber-500"
                      aria-hidden="true"
                    />
                    <span>{existingFeedback.rating}/10</span>
                  </span>
                ) : (
                  <span className="font-mono text-xs font-semibold text-primary">
                    {inlineRating}/10
                  </span>
                )}
              </div>

              {existingFeedback ? (
                <div className="space-y-2 text-xs">
                  <p className="leading-relaxed text-ink-secondary">{existingFeedback.note}</p>
                  <p className="text-[11px] text-ink-muted">
                    Tersimpan di Memori AI. Kelola atau hapus di{' '}
                    <Link to="/settings" className="font-medium text-primary hover:underline">
                      Settings
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div
                    className="grid grid-cols-5 gap-1"
                    role="radiogroup"
                    aria-label="Nilai kecocokan mitra 1 sampai 10"
                  >
                    {Array.from({ length: 10 }, (_, idx) => idx + 1).map((val) => {
                      const filled = val <= inlineRating;
                      const selected = val === inlineRating;
                      return (
                        <button
                          key={val}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={isSavingInlineFeedback}
                          onClick={() => setInlineRating(val)}
                          className={`flex h-8 cursor-pointer items-center justify-center gap-0.5 rounded-lg border font-mono text-[11px] font-medium transition-colors ${
                            selected
                              ? 'border-primary bg-pastel-sage/75 text-rail'
                              : filled
                                ? 'border-amber-200 bg-amber-50/70 text-ink-primary'
                                : 'border-[rgba(55,53,47,0.1)] bg-white text-ink-muted hover:bg-panel-muted'
                          }`}
                        >
                          <Star
                            className={`h-2.5 w-2.5 ${
                              filled ? 'fill-amber-400 text-amber-500' : 'text-ink-muted/50'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{val}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="detail-inline-fb" className="text-xs">
                      Catatan untuk AI
                    </Label>
                    <Textarea
                      id="detail-inline-fb"
                      rows={2}
                      disabled={isSavingInlineFeedback}
                      placeholder="Apa yang cocok atau perlu dihindari AI di pencarian berikutnya?"
                      value={inlineNote}
                      onChange={(e) => setInlineNote(e.target.value)}
                      className="text-xs"
                    />
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={isSavingInlineFeedback}
                    onClick={() => void handleSaveInlineFeedback()}
                    className="min-h-[38px] w-full rounded-full"
                  >
                    {isSavingInlineFeedback ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <span>Simpan Feedback ke Memori AI</span>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      <SearchFeedbackDialog
        open={feedbackOpen}
        onOpenChange={setFeedbackOpen}
        leadId={lead.id}
        companyName={lead.company_name}
      />
    </div>
  );
}
