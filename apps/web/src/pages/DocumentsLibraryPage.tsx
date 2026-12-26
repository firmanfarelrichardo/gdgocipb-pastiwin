import { ProposalListItemSchema, type DocMode, type ProposalListItem } from '@temuinrekan/shared';
import { Download, Eye, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { FeatureIcon, type FeatureIconName } from '@/components/brand';
import { DocModeBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { Button } from '@/components/ui/button';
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

export function DocumentsLibraryPage() {
  const { workspaceId } = useWorkspace();
  const [proposals, setProposals] = useState<ProposalListItem[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | DocMode>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const loadProposals = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    setError(null);
    try {
      const query = modeFilter === 'ALL' ? '' : `?docMode=${encodeURIComponent(modeFilter)}`;
      const data = await apiFetch(`/api/proposals${query}`, {
        workspaceId,
        schema: ProposalsListResponseSchema,
      });
      setProposals(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Gagal memuat daftar dokumen kerja sama.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [modeFilter, workspaceId]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Documents Library"
        subtitle="Masuk 1 klik untuk melihat seluruh dokumen kerja sama B2B (PDF unggahan, template .docx terisi otomatis, dan proposal PDF hasil AI)."
        iconName="agent-document"
      />
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="agent-document" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Documents Library
          </h1>
        </div>
        <Button asChild size="sm" className="min-h-[40px] rounded-full px-4 sm:min-h-[36px]">
          <Link to="/command-center">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buat Dokumen</span>
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter mode dokumen">
        {(
          [
            { id: 'ALL', label: 'Semua Mode' },
            { id: 'FILLED_DOCX', label: 'Auto-Fill .docx' },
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

      {error ? (
        <ErrorAlert
          title="Gagal memuat Documents Library"
          message={error.message}
          code={error.code}
          onRetry={() => void loadProposals()}
        />
      ) : null}

      {isLoading ? (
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
              ? 'Jalankan agen dari Command Center agar mitra yang lolos kualifikasi otomatis dibuatkan dokumen kerja sama.'
              : 'Ubah filter ke Semua Mode atau buat dokumen baru melalui Command Center.'
          }
          primaryAction={{ label: 'Buka Command Center', to: '/command-center' }}
          secondaryAction={
            modeFilter !== 'ALL'
              ? { label: 'Tampilkan Semua', onClick: () => setModeFilter('ALL') }
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {proposals.map((doc) => {
            const downloadUrl = buildWorkspaceUrl(`/api/proposals/${doc.id}/file`, workspaceId);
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
                      ? ` | ${variableCount} variabel terisi`
                      : doc.doc_mode === 'AI_PDF' && recommendedTier
                        ? ` | Rekomendasi ${recommendedTier}`
                        : ' | Tier 0'}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button asChild size="sm" className="min-h-[40px] flex-1 rounded-full sm:min-h-[36px]">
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
      )}
    </div>
  );
}
