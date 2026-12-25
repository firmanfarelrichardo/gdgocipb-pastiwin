import {
  AiProposalContentSchema,
  ProposalDetailResponseSchema,
  type ProposalDetailResponse,
} from '@temuinrekan/shared';
import { ArrowLeft, CheckCircle2, Download, ExternalLink, FileText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '@/components/brand';
import { DocModeBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, buildWorkspaceUrl, isApiClientError } from '@/lib/api';

const idr = new Intl.NumberFormat('id-ID');

export function DocumentPreviewPage() {
  const { id } = useParams();
  const { workspaceId } = useWorkspace();
  const [detail, setDetail] = useState<ProposalDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const loadDetail = useCallback(async () => {
    if (!workspaceId || !id) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch(`/api/proposals/${encodeURIComponent(id)}`, {
        workspaceId,
        schema: ProposalDetailResponseSchema,
      });
      setDetail(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Gagal memuat detail dokumen kerja sama.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, workspaceId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Document Previewer"
        subtitle="Masuk 1 klik untuk meninjau dokumen kerja sama B2B, variabel template .docx, atau proposal PDF."
        iconName="agent-document"
      />
    );
  }

  if (isLoading) {
    return <LoadingSkeleton label="Memuat pratinjau dokumen..." variant="document" />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          to="/documents"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Documents Library</span>
        </Link>
        <ErrorAlert
          title="Dokumen tidak dapat ditampilkan"
          message={error.message}
          code={error.code}
          onRetry={() => void loadDetail()}
        />
      </div>
    );
  }

  if (!detail) {
    return (
      <EmptyState
        title="Dokumen Tidak Ditemukan"
        description="Dokumen yang diminta tidak tersedia pada workspace aktif."
        primaryAction={{ label: 'Kembali ke Documents Library', to: '/documents' }}
      />
    );
  }

  const doc = detail.proposal;
  const companyName = doc.lead?.company_name ?? 'Mitra B2B';
  const fileEndpointUrl = buildWorkspaceUrl(`/api/proposals/${doc.id}/file`, workspaceId);
  const isPdf = doc.doc_mode === 'AI_PDF' || doc.doc_mode === 'UPLOADED_PDF';

  const parsedAiContent =
    doc.doc_mode === 'AI_PDF' && doc.structured_content_json
      ? AiProposalContentSchema.safeParse(doc.structured_content_json)
      : null;
  const aiContent = parsedAiContent?.success ? parsedAiContent.data : null;

  const templateVars =
    doc.doc_mode === 'FILLED_DOCX' && doc.template_variables_json
      ? Object.entries(doc.template_variables_json).map(([k, v]) => [k, String(v ?? '')] as const)
      : [];

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <Link
            to="/documents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Documents Library</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-[24px] font-medium leading-tight tracking-[-0.02em] sm:text-[28px]">
              {companyName}
            </h1>
            <DocModeBadge mode={doc.doc_mode} />
          </div>
          <p className="font-mono text-xs text-ink-muted">{doc.file_name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm" className="min-h-[40px] rounded-full sm:min-h-[36px]">
            <Link to={`/leads/${doc.lead_id}`}>Detail Mitra</Link>
          </Button>
          <Button asChild size="sm" className="min-h-[40px] rounded-full px-4 sm:min-h-[36px]">
            <a href={fileEndpointUrl} target="_blank" rel="noreferrer">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh Berkas</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Mode 1 & Mode 3: Real PDF iframe preview */}
      {isPdf ? (
        <section
          aria-label="Pratinjau berkas PDF"
          className="mx-auto max-w-4xl overflow-hidden rounded-[24px] border border-[rgba(55,53,47,0.1)] bg-white shadow-surface-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(55,53,47,0.08)] px-5 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Pratinjau PDF Langsung</span>
            </div>
            <a
              href={fileEndpointUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Buka di Tab Baru</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
          <iframe
            title={`Pratinjau PDF ${doc.file_name}`}
            src={fileEndpointUrl}
            width={896}
            height={560}
            className="h-[520px] w-full bg-panel-muted sm:h-[620px]"
          />
        </section>
      ) : null}

      {/* Editorial Document Metadata & Structured Breakdown */}
      <div className="mx-auto max-w-4xl rounded-[24px] border border-[rgba(55,53,47,0.1)] bg-white p-6 shadow-surface-2 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(55,53,47,0.08)] pb-5">
          <BrandLogo size="sm" />
          <span className="font-mono text-xs text-ink-muted">{doc.doc_mode}</span>
        </div>

        {/* Mode 2: Filled .docx variables */}
        {doc.doc_mode === 'FILLED_DOCX' ? (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-medium text-ink-primary">
                Variabel Template .docx Terisi Otomatis
              </h2>
              <span className="font-mono text-xs text-ink-muted">
                {templateVars.length} variabel
              </span>
            </div>

            {templateVars.length > 0 ? (
              <div className="overflow-x-auto rounded-2xl border border-[rgba(55,53,47,0.08)]">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead className="bg-panel-muted text-xs text-ink-secondary">
                    <tr>
                      <th className="px-4 py-2.5 font-mono font-medium">Placeholder</th>
                      <th className="px-4 py-2.5 font-medium">Nilai Terisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(55,53,47,0.06)]">
                    {templateVars.map(([key, value]) => (
                      <tr key={key}>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-primary-hover">
                          {`{{${key}}}`}
                        </td>
                        <td className="px-4 py-3 text-sm text-ink-primary">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-2xl bg-panel-muted p-4 text-sm text-ink-secondary">
                Dokumen .docx ini dipakai tanpa penggantian variabel placeholder.
              </p>
            )}

            <Separator />

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel-muted p-4">
              <p className="text-xs text-ink-secondary">
                Berkas Word (.docx) siap diunduh dan dibuka di Microsoft Word atau Google Docs tanpa merusak format kop surat asli.
              </p>
              <Button asChild size="sm" variant="secondary" className="rounded-full bg-white">
                <a href={fileEndpointUrl} target="_blank" rel="noreferrer">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh .docx</span>
                </a>
              </Button>
            </div>
          </div>
        ) : null}

        {/* Mode 3: AI Generated Proposal PDF structured summary */}
        {doc.doc_mode === 'AI_PDF' && aiContent ? (
          <div className="mt-6 space-y-6">
            <h2 className="font-serif text-2xl font-medium text-ink-primary">
              {aiContent.proposal_title}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-pastel-butter/45 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5C430B]">
                  Temuan Audit
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-primary">
                  {aiContent.identified_gaps.map((gap, index) => (
                    <li key={gap}>
                      {index + 1}. {gap}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-pastel-sage/65 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1E4B35]">
                  Solusi Diusulkan
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-primary">
                  {aiContent.proposed_solutions.map((sol, index) => (
                    <li key={sol}>
                      {index + 1}. {sol}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {aiContent.packages.map((pkg) => {
                const isRec = pkg.tier === aiContent.recommended_tier;
                return (
                  <div
                    key={pkg.tier}
                    className={`rounded-2xl border p-4 ${
                      isRec
                        ? 'border-primary bg-pastel-sage/45 shadow-surface-1'
                        : 'border-[rgba(55,53,47,0.08)] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary-hover">
                        {pkg.tier}
                      </span>
                      {isRec ? <Badge variant="pastelSage">Rekomendasi</Badge> : null}
                    </div>
                    <p className="mt-2 text-sm font-semibold text-ink-primary">{pkg.name}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-rail">
                      Rp {idr.format(pkg.price_idr)}
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-ink-secondary">
                      {pkg.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Mode 1: Uploaded PDF Summary */}
        {doc.doc_mode === 'UPLOADED_PDF' ? (
          <div className="mt-6 space-y-4">
            <h2 className="font-serif text-xl font-medium text-ink-primary">
              Ringkasan Teks PDF Unggahan (Tier 0)
            </h2>
            <div className="whitespace-pre-line rounded-2xl bg-panel-muted p-5 text-sm leading-relaxed text-ink-secondary">
              {detail.extracted_text ??
                'Dokumen PDF dilampirkan langsung tanpa pemanggilan LLM (Tier 0).'}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
