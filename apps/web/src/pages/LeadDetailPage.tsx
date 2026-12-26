import {
  LeadDetailResponseSchema,
  PartnerAuditSchema,
  type LeadDetailResponse,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RubricCard, type RubricEvaluationView } from '@/components/domain/RubricCard';
import { ScoreBadge } from '@/components/domain/ScoreBadge';
import {
  ApprovalStatusBadge,
  DataSourceBadge,
  DocModeBadge,
  LeadStatusBadge,
} from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, buildWorkspaceUrl, isApiClientError } from '@/lib/api';

function extractReviews(rawPlaceData: Record<string, unknown>): Array<{
  text: string;
  rating: number | null;
  author: string | null;
}> {
  const raw = rawPlaceData.reviews;
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3)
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

export function LeadDetailPage() {
  const { id } = useParams();
  const { workspaceId } = useWorkspace();

  const [detail, setDetail] = useState<LeadDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
        title="Partner Detail & Audit"
        subtitle="Masuk untuk meninjau laporan audit berbasis bukti, data Google Places, dan tautan dokumen mitra."
        iconName="feature-central-crm"
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-w-0 space-y-6">
        <Skeleton className="h-12 w-2/3 rounded-xl bg-[#E9EFE8]" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Skeleton className="h-80 rounded-2xl bg-[#E9EFE8] xl:col-span-8" />
          <Skeleton className="h-80 rounded-2xl bg-[#E9EFE8] xl:col-span-4" />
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

  const parsedAudit = PartnerAuditSchema.safeParse(lead.rubric_evaluation_json);
  const rawEval = lead.rubric_evaluation_json;
  const criteriaScores: RubricEvaluationView[] = parsedAudit.success
    ? parsedAudit.data.criteria_scores
    : Array.isArray(rawEval.criteria_scores)
      ? (rawEval.criteria_scores as RubricEvaluationView[])
      : [];

  const passedHardFilters =
    parsedAudit.success
      ? parsedAudit.data.passed_hard_filters
      : rawEval.passed_hard_filters !== false;
  const failedFilterReason =
    parsedAudit.success
      ? parsedAudit.data.failed_filter_reason
      : typeof rawEval.failed_filter_reason === 'string'
        ? rawEval.failed_filter_reason
        : null;
  const executiveSummary =
    parsedAudit.success
      ? parsedAudit.data.executive_summary
      : typeof rawEval.executive_summary === 'string'
        ? rawEval.executive_summary
        : null;
  const recommendedAngle =
    parsedAudit.success
      ? parsedAudit.data.recommended_angle
      : typeof rawEval.recommended_angle === 'string'
        ? rawEval.recommended_angle
        : 'Gunakan ringkasan profil bisnis dan lampiran dokumen kerja sama untuk pendekatan awal.';

  const phone =
    typeof lead.contact_info_json?.phone === 'string' ? lead.contact_info_json.phone : null;
  const website =
    typeof lead.contact_info_json?.website === 'string' ? lead.contact_info_json.website : null;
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

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            to="/leads"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Central CRM</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
              {lead.company_name}
            </h1>
            <ScoreBadge score={lead.qualification_score} threshold={scoreThreshold} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LeadStatusBadge status={lead.status} />
            <DataSourceBadge source={lead.data_source} />
            <Badge variant="outline" className="rounded-full text-xs">
              {lead.category}
            </Badge>
            <Badge variant="outline" className="rounded-full font-mono text-[11px]">
              {businessStatus}
            </Badge>
          </div>
        </div>

        {lead.last_run_id ? (
          <Button asChild variant="secondary" size="sm" className="rounded-full">
            <Link to={`/runs/${lead.last_run_id}`}>Lihat Run Trace</Link>
          </Button>
        ) : null}
      </div>

      {!passedHardFilters && failedFilterReason ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/60 p-4 text-sm text-status-dangerText"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{failedFilterReason}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Evidence-Grounded Rubric Breakdown */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink-primary">
                Rincian Skor &amp; Bukti Audit (Evidence Grounding)
              </h2>
              <span className="font-mono text-xs text-ink-muted">
                Ambang &gt;= {scoreThreshold}
              </span>
            </div>

            {executiveSummary ? (
              <p className="mb-4 rounded-2xl bg-panel-muted p-4 text-sm leading-relaxed text-ink-secondary">
                {executiveSummary}
              </p>
            ) : null}

            {criteriaScores.length > 0 ? (
              <RubricCard evaluation={criteriaScores} />
            ) : (
              <p className="text-xs text-ink-muted">
                Rincian per butir kriteria belum tersedia pada entri seed ini. Jalankan audit baru di Command Center untuk melihat kutipan bukti lengkap.
              </p>
            )}
          </div>

          {reviews.length > 0 ? (
            <div className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6">
              <h2 className="mb-3 text-sm font-semibold text-ink-primary">
                Cuplikan Ulasan Direktori
              </h2>
              <div className="space-y-2.5">
                {reviews.map((review, index) => (
                  <div
                    key={`${review.author ?? 'review'}-${index}`}
                    className="rounded-xl border border-[rgba(55,53,47,0.06)] bg-panel-muted/50 p-3 text-xs"
                  >
                    <p className="leading-relaxed text-ink-secondary">&ldquo;{review.text}&rdquo;</p>
                    <p className="mt-1.5 font-mono text-[11px] text-ink-muted">
                      {review.author ?? 'Pengulas'}
                      {review.rating !== null ? ` · ${review.rating}/5` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Partner Metadata, Document & Outreach Links */}
        <aside className="min-w-0 xl:col-span-4">
          <div className="space-y-4 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 xl:sticky xl:top-[84px]">
            <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs">
              <p className="font-semibold text-ink-primary">Kontak &amp; Lokasi</p>
              <div className="flex items-start gap-2 text-ink-secondary">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{lead.address ?? lead.city}</span>
              </div>
              <div className="flex items-center gap-2 text-ink-secondary">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="font-mono">{phone ?? 'Tidak tersedia'}</span>
              </div>
              <div className="flex items-center gap-2 text-ink-secondary">
                <Globe className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {website ? (
                  <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-w-0 items-center gap-1 truncate font-mono text-primary underline"
                  >
                    <span className="truncate">{website}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="font-mono">Belum punya website</span>
                )}
              </div>
              {rating !== null ? (
                <div className="flex items-center gap-2 text-ink-secondary">
                  <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
                  <span className="font-mono">
                    {rating.toFixed(1).replace('.', ',')} ({reviewCount} ulasan)
                  </span>
                </div>
              ) : null}
            </div>

            <div className="space-y-2 rounded-2xl bg-white p-4 text-xs">
              <p className="font-semibold text-ink-primary">Sudut Penawaran</p>
              <p className="leading-relaxed text-ink-secondary">{recommendedAngle}</p>
            </div>

            {linkedProposal ? (
              <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                    <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Dokumen Kerja Sama</span>
                  </span>
                  <DocModeBadge mode={linkedProposal.doc_mode} />
                </div>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {linkedProposal.file_url}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="secondary" size="sm" className="flex-1 rounded-full">
                    <Link to={`/documents/${linkedProposal.id}`}>Pratinjau</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="rounded-full">
                    <a
                      href={buildWorkspaceUrl(`/api/proposals/${linkedProposal.id}/file`, workspaceId)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Unduh
                    </a>
                  </Button>
                </div>
              </div>
            ) : null}

            {linkedOutreach ? (
              <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Status Penawaran</span>
                  </span>
                  <ApprovalStatusBadge status={linkedOutreach.approval_status} />
                </div>
                <Button asChild size="sm" className="w-full rounded-full">
                  <Link
                    to={linkedOutreach.approval_status === 'PENDING_APPROVAL' ? '/approvals' : '/inbox'}
                  >
                    {linkedOutreach.approval_status === 'PENDING_APPROVAL'
                      ? 'Tinjau di Approval Gate'
                      : 'Lihat di Sandbox Inbox'}
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
