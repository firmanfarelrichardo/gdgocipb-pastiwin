import { Download, Eye, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FeatureIcon, type FeatureIconName } from '@/components/brand';
import { DocModeBadge } from '@/components/domain/StatusBadge';
import { Button } from '@/components/ui/button';
import { useDemoData, type DemoProposal, type DocMode } from '@/mocks/demoStore';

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

function downloadSummaryFile(doc: DemoProposal) {
  const payload = JSON.stringify(doc, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.id}-preview.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Berkas ${doc.file_name} diunduh.`);
}

export function DocumentsLibraryPage() {
  const { proposals } = useDemoData();
  const [modeFilter, setModeFilter] = useState<'ALL' | DocMode>('ALL');

  const filtered =
    modeFilter === 'ALL' ? proposals : proposals.filter((doc) => doc.doc_mode === modeFilter);

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="agent-document" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Documents Library
          </h1>
        </div>
        <Button asChild size="sm" className="rounded-full px-4">
          <Link to="/command-center">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buat Dokumen</span>
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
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
            onClick={() => setModeFilter(item.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              modeFilter === item.id
                ? 'bg-rail text-white'
                : 'bg-panel-muted text-ink-secondary hover:bg-pastel-sage hover:text-rail'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((doc) => (
          <article
            key={doc.id}
            className="flex min-w-0 flex-col justify-between gap-4 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1 transition-all hover:border-primary/30 hover:shadow-surface-2"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <FeatureIcon name={MODE_ICON[doc.doc_mode]} framed size={24} frameTone="sage" />
                <DocModeBadge mode={doc.doc_mode} />
              </div>

              <div className="space-y-1">
                <h2 className="truncate text-base font-semibold text-ink-primary">
                  {doc.company_name}
                </h2>
                <p className="truncate font-mono text-xs text-ink-muted" title={doc.file_name}>
                  {doc.file_name}
                </p>
              </div>

              <p className="font-mono text-[11px] text-ink-muted">
                {dateFmt.format(new Date(doc.created_at))}
                {doc.template_variables
                  ? ` · ${Object.keys(doc.template_variables).length} variabel terisi`
                  : doc.ai_content
                    ? ` · Rekomendasi ${doc.ai_content.recommended_tier}`
                    : ' · Tier 0'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button asChild size="sm" className="flex-1 rounded-full">
                <Link to={`/documents/${doc.id}`}>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pratinjau</span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-full"
                aria-label={`Unduh ${doc.file_name}`}
                onClick={() => downloadSummaryFile(doc)}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
