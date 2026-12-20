import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { RubricCard } from '@/components/domain/RubricCard';
import { ScoreBadge } from '@/components/domain/ScoreBadge';
import {
  ApprovalStatusBadge,
  DataSourceBadge,
  DocModeBadge,
  LeadStatusBadge,
} from '@/components/domain/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useDemoData } from '@/mocks/demoStore';

export function LeadDetailPage() {
  const { id } = useParams();
  const { leads, proposals, outreach } = useDemoData();

  const lead = leads.find((item) => item.id === id) ?? leads[0];
  if (!lead) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-2xl font-medium">Mitra tidak ditemukan</h1>
        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to="/leads">Kembali ke CRM</Link>
        </Button>
      </div>
    );
  }

  const linkedProposal = proposals.find((p) => p.lead_id === lead.id);
  const linkedOutreach = outreach.find((o) => o.lead_id === lead.id);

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
            <ScoreBadge score={lead.qualification_score} threshold={lead.score_threshold} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LeadStatusBadge status={lead.status} />
            <DataSourceBadge source={lead.data_source} />
            <Badge variant="outline" className="rounded-full text-xs">
              {lead.category}
            </Badge>
            <Badge variant="outline" className="rounded-full font-mono text-[11px]">
              {lead.business_status}
            </Badge>
          </div>
        </div>

        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to={`/runs/${lead.last_run_id}`}>Lihat Run Trace</Link>
        </Button>
      </div>

      {!lead.passed_hard_filters && lead.failed_filter_reason ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/60 p-4 text-sm text-status-dangerText"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{lead.failed_filter_reason}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Evidence-Grounded Rubric Breakdown */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          <div className="rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink-primary">
                Rincian Skor &amp; Bukti Audit
              </h2>
              <span className="font-mono text-xs text-ink-muted">
                Ambang &gt;= {lead.score_threshold}
              </span>
            </div>
            <RubricCard evaluation={lead.criteria_scores} />
          </div>
        </div>

        {/* Right: Partner Metadata, Document & Outreach Links */}
        <aside className="min-w-0 xl:col-span-4">
          <div className="space-y-4 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 xl:sticky xl:top-[84px]">
            <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs">
              <p className="font-semibold text-ink-primary">Kontak &amp; Lokasi</p>
              <div className="flex items-start gap-2 text-ink-secondary">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{lead.address}</span>
              </div>
              <div className="flex items-center gap-2 text-ink-secondary">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="font-mono">{lead.phone ?? 'Tidak tersedia'}</span>
              </div>
              <div className="flex items-center gap-2 text-ink-secondary">
                <Globe className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate font-mono">{lead.website ?? 'Belum punya website'}</span>
              </div>
              {lead.rating !== null ? (
                <div className="flex items-center gap-2 text-ink-secondary">
                  <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
                  <span className="font-mono">
                    {lead.rating.toFixed(1).replace('.', ',')} ({lead.review_count} ulasan)
                  </span>
                </div>
              ) : null}
            </div>

            <div className="space-y-2 rounded-2xl bg-white p-4 text-xs">
              <p className="font-semibold text-ink-primary">Sudut Penawaran</p>
              <p className="leading-relaxed text-ink-secondary">{lead.recommended_angle}</p>
            </div>

            {linkedProposal ? (
              <div className="space-y-2.5 rounded-2xl bg-white p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                    <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Dokumen</span>
                  </span>
                  <DocModeBadge mode={linkedProposal.doc_mode} />
                </div>
                <p className="truncate font-mono text-[11px] text-ink-muted">
                  {linkedProposal.file_name}
                </p>
                <Button asChild variant="secondary" size="sm" className="w-full rounded-full">
                  <Link to={`/documents/${linkedProposal.id}`}>Buka Pratinjau</Link>
                </Button>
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
