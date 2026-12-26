import {
  DEFAULT_SCORE_THRESHOLD,
  LeadListItemSchema,
  type DataSource,
  type LeadListItem,
  type LeadStatus,
} from '@temuinrekan/shared';
import { AlertCircle, Building2, Download, RefreshCw, Search, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FeatureIcon } from '@/components/brand';
import { ScoreBadge } from '@/components/domain/ScoreBadge';
import { SearchFeedbackDialog } from '@/components/domain/SearchFeedbackDialog';
import { DataSourceBadge, LeadStatusBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const STATUS_FILTERS: Array<{ id: 'ALL' | LeadStatus; label: string }> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'SHORTLISTED', label: 'Dipilih' },
  { id: 'QUALIFIED', label: 'Lolos' },
  { id: 'DOC_READY', label: 'Dokumen Siap' },
  { id: 'CONTACTED', label: 'Dihubungi' },
  { id: 'DISQUALIFIED', label: 'Gugur' },
  { id: 'REJECTED_BY_USER', label: 'Diabaikan' },
  { id: 'NEW', label: 'Baru' },
  { id: 'FAILED', label: 'Gagal' },
];

type ScoreBand = 'ALL' | 'HIGH' | 'QUALIFIED' | 'LOW';

const SCORE_BANDS: Array<{ id: ScoreBand; label: string; min?: number; max?: number }> = [
  { id: 'ALL', label: 'Semua Skor' },
  { id: 'QUALIFIED', label: '>= 65 (Lolos)', min: 65 },
  { id: 'HIGH', label: '>= 80 (Prioritas)', min: 80 },
  { id: 'LOW', label: '< 65 (Rendah)', max: 64 },
];

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getContactPhone(lead: LeadListItem): string {
  const phone = lead.contact_info_json?.phone;
  return typeof phone === 'string' && phone.trim().length > 0 ? phone : '';
}

function getPlaceRating(lead: LeadListItem): { rating: number | null; count: number } {
  const rawRating = lead.raw_place_data_json?.rating;
  const rawCount = lead.raw_place_data_json?.userRatingCount;
  const rating = typeof rawRating === 'number' && Number.isFinite(rawRating) ? rawRating : null;
  const count = typeof rawCount === 'number' && Number.isFinite(rawCount) ? rawCount : 0;
  return { rating, count };
}

export function LeadsDirectoryPage() {
  const { workspaceId, workspace } = useWorkspace();
  const [leads, setLeads] = useState<LeadListItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | LeadStatus>('ALL');
  const [source, setSource] = useState<'ALL' | DataSource>('ALL');
  const [scoreBand, setScoreBand] = useState<ScoreBand>('ALL');
  const [feedbackTarget, setFeedbackTarget] = useState<{
    leadId: string;
    companyName: string;
  } | null>(null);
  const pagination = usePagination(leads, 8);
  const feedbackMemories = workspace?.business_context_json?.search_feedback_memories ?? [];

  const findExistingFeedback = (lead: LeadListItem) => {
    const normalizedName = lead.company_name.trim().toLowerCase();
    return feedbackMemories.find(
      (item) =>
        (item.lead_id && item.lead_id === lead.id) ||
        item.company_name.trim().toLowerCase() === normalizedName,
    );
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadLeads = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const params = new URLSearchParams();
      if (status !== 'ALL') params.set('status', status);
      if (source !== 'ALL') params.set('dataSource', source);
      if (debouncedSearch) params.set('search', debouncedSearch);

      const band = SCORE_BANDS.find((b) => b.id === scoreBand);
      if (band?.min !== undefined) params.set('minScore', String(band.min));
      if (band?.max !== undefined) params.set('maxScore', String(band.max));

      const queryString = params.toString();
      const path = queryString ? `/api/leads?${queryString}` : '/api/leads';

      const data = await apiFetch(path, {
        workspaceId,
        schema: LeadListItemSchema.array(),
      });
      setLeads(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memuat daftar mitra CRM.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, scoreBand, source, status, workspaceId]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Central CRM"
        subtitle="Masuk untuk meninjau daftar calon mitra B2B, menyaring skor rubrik, dan mengekspor CSV/JSON."
        iconName="feature-central-crm"
      />
    );
  }

  const handleExportCsv = () => {
    const header = [
      'company_name',
      'category',
      'city',
      'qualification_score',
      'status',
      'data_source',
      'phone',
      'address',
    ];
    const rows = leads.map((l) =>
      [
        l.company_name,
        l.category,
        l.city,
        String(l.qualification_score),
        l.status,
        l.data_source,
        getContactPhone(l),
        l.address ?? '',
      ]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadBlob([header.join(','), ...rows].join('\n'), 'temuinrekan-crm-leads.csv', 'text/csv');
    toast.success(`CSV diekspor (${leads.length} mitra).`);
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify(leads, null, 2),
      'temuinrekan-crm-leads.json',
      'application/json',
    );
    toast.success(`JSON diekspor (${leads.length} mitra).`);
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-central-crm" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Central CRM
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => void loadLeads()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Segarkan</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={handleExportCsv}
            disabled={leads.length === 0}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={handleExportJson}
            disabled={leads.length === 0}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ekspor JSON</span>
          </Button>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-dangerBorder bg-status-dangerBg/50 p-4 text-sm text-status-dangerText"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadLeads()}>
            Coba Lagi
          </Button>
        </div>
      ) : null}

      {/* Filter & Search Card */}
      <div className="space-y-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative min-w-0 flex-1 md:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama bisnis, kota, kategori..."
              aria-label="Cari calon mitra"
              className="rounded-full pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'Semua Sumber' },
                { id: 'GOOGLE_PLACES', label: 'Google Places' },
                { id: 'SIMULATED_FALLBACK', label: 'Direktori Demo' },
                { id: 'CUSTOM_INPUT', label: 'Kustom' },
              ] as const
            ).map((src) => (
              <button
                key={src.id}
                type="button"
                onClick={() => setSource(src.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  source === src.id
                    ? 'bg-pastel-sky text-[#17415A]'
                    : 'bg-panel-muted text-ink-muted hover:text-ink-primary'
                }`}
              >
                {src.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatus(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  status === item.id
                    ? 'bg-rail text-white'
                    : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SCORE_BANDS.map((band) => (
              <button
                key={band.id}
                type="button"
                onClick={() => setScoreBand(band.id)}
                className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  scoreBand === band.id
                    ? 'bg-pastel-sage text-primary-hover ring-1 ring-primary/30'
                    : 'bg-panel-muted text-ink-muted hover:text-ink-primary'
                }`}
              >
                {band.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#E9EFE8]" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-primary">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-primary">
              Tidak ada mitra yang cocok dengan filter
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Ubah filter di atas atau jalankan pencarian baru di Command Center.
            </p>
            <Button asChild size="sm" className="mt-4 rounded-full">
              <Link to="/command-center">Cari Mitra di Command Center</Link>
            </Button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-3">Perusahaan</TableHead>
                  <TableHead className="px-3">Kota</TableHead>
                  <TableHead className="px-3">Rating</TableHead>
                  <TableHead className="px-3">Sumber</TableHead>
                  <TableHead className="px-3">Status</TableHead>
                  <TableHead className="px-3 text-right">Skor</TableHead>
                  <TableHead className="px-3 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedItems.map((lead) => {
                  const { rating, count } = getPlaceRating(lead);
                  return (
                    <TableRow key={lead.id}>
                      <TableCell className="max-w-[240px] px-3">
                        <p className="truncate font-semibold text-ink-primary">{lead.company_name}</p>
                        <p className="truncate text-xs text-ink-muted">{lead.category}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 text-xs text-ink-secondary">
                        {lead.city}
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 font-mono text-xs tabular-nums text-ink-secondary">
                        {rating !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                            <span>{rating.toFixed(1).replace('.', ',')}</span>
                            <span className="text-ink-muted">({count})</span>
                          </span>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3">
                        <DataSourceBadge source={lead.data_source} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3">
                        <LeadStatusBadge status={lead.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 text-right">
                        <ScoreBadge
                          score={lead.qualification_score}
                          threshold={lead.score_threshold ?? DEFAULT_SCORE_THRESHOLD}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {(() => {
                            const existingFb = findExistingFeedback(lead);
                            if (existingFb) {
                              return (
                                <span
                                  title="Sudah diberi feedback. Hapus di Settings jika ingin menilai ulang."
                                  className="inline-flex h-8 items-center gap-1 rounded-full bg-panel-muted px-2.5 font-mono text-[11px] font-medium text-ink-muted"
                                >
                                  <Star
                                    className="h-3 w-3 fill-amber-400 text-amber-500"
                                    aria-hidden="true"
                                  />
                                  <span>{existingFb.rating}/10</span>
                                </span>
                              );
                            }
                            return (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setFeedbackTarget({
                                    leadId: lead.id,
                                    companyName: lead.company_name,
                                  })
                                }
                                className="h-8 rounded-full px-2.5 text-xs text-ink-secondary hover:text-primary"
                              >
                                <Star className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Feedback</span>
                              </Button>
                            );
                          })()}
                          <Button asChild variant="ghost" size="sm" className="h-8 rounded-full px-3 text-xs">
                            <Link to={`/leads/${lead.id}`}>Audit</Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <PaginationBar
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              onPageChange={pagination.setCurrentPage}
              className="mt-4"
            />
          </div>
        )}
      </div>

      <SearchFeedbackDialog
        open={feedbackTarget !== null}
        onOpenChange={(open) => {
          if (!open) setFeedbackTarget(null);
        }}
        leadId={feedbackTarget?.leadId ?? null}
        companyName={feedbackTarget?.companyName ?? ''}
      />
    </div>
  );
}
