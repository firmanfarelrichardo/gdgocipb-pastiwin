import { Download, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FeatureIcon } from '@/components/brand';
import { ScoreBadge } from '@/components/domain/ScoreBadge';
import { DataSourceBadge, LeadStatusBadge } from '@/components/domain/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDemoData, type DataSource, type LeadStatus } from '@/mocks/demoStore';

const STATUS_FILTERS: Array<{ id: 'ALL' | LeadStatus; label: string }> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'QUALIFIED', label: 'Lolos' },
  { id: 'DOC_READY', label: 'Dokumen Siap' },
  { id: 'CONTACTED', label: 'Dihubungi' },
  { id: 'DISQUALIFIED', label: 'Gugur' },
  { id: 'NEW', label: 'Baru' },
  { id: 'FAILED', label: 'Gagal' },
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

export function LeadsDirectoryPage() {
  const { leads } = useDemoData();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | LeadStatus>('ALL');
  const [source, setSource] = useState<'ALL' | DataSource>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (status !== 'ALL' && lead.status !== status) return false;
      if (source !== 'ALL' && lead.data_source !== source) return false;
      if (
        q &&
        !lead.company_name.toLowerCase().includes(q) &&
        !lead.city.toLowerCase().includes(q) &&
        !lead.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, search, status, source]);

  const handleExportCsv = () => {
    const header = ['company_name', 'category', 'city', 'score', 'status', 'data_source', 'phone'];
    const rows = filtered.map((l) =>
      [
        l.company_name,
        l.category,
        l.city,
        String(l.qualification_score),
        l.status,
        l.data_source,
        l.phone ?? '',
      ]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadBlob([header.join(','), ...rows].join('\n'), 'temuinrekan-crm-leads.csv', 'text/csv');
    toast.success(`CSV diekspor (${filtered.length} mitra).`);
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify(filtered, null, 2),
      'temuinrekan-crm-leads.json',
      'application/json',
    );
    toast.success(`JSON diekspor (${filtered.length} mitra).`);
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
          <Button variant="secondary" size="sm" className="rounded-full" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </Button>
          <Button variant="secondary" size="sm" className="rounded-full" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>JSON</span>
          </Button>
        </div>
      </div>

      {/* Filter & Search Card */}
      <div className="space-y-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative min-w-0 flex-1 md:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-10 text-center text-sm text-ink-muted">
            Tidak ada mitra yang cocok dengan filter.
          </div>
        ) : (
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
              {filtered.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="max-w-[240px] px-3">
                    <p className="truncate font-semibold text-ink-primary">{lead.company_name}</p>
                    <p className="truncate text-xs text-ink-muted">{lead.category}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 text-xs text-ink-secondary">
                    {lead.city}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 font-mono text-xs tabular-nums text-ink-secondary">
                    {lead.rating !== null ? (
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                        <span>{lead.rating.toFixed(1).replace('.', ',')}</span>
                        <span className="text-ink-muted">({lead.review_count})</span>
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
                    <ScoreBadge score={lead.qualification_score} threshold={lead.score_threshold} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 text-right">
                    <Button asChild variant="ghost" size="sm" className="h-8 rounded-full px-3 text-xs">
                      <Link to={`/leads/${lead.id}`}>Audit</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
