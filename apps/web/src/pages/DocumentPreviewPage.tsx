import {
  AiProposalContentSchema,
  ProposalDetailResponseSchema,
  type ProposalDetailResponse,
} from '@temuinrekan/shared';
import { ArrowLeft, Download, ExternalLink, FileText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '@/components/brand';
import { DocModeBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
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

        {/* Mode 3: AI Generated Proposal PDF clean typographic summary (tanpa container bertumpuk) */}
        {doc.doc_mode === 'AI_PDF' && aiContent ? (
          <div className="mt-6 space-y-6">
            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-medium text-ink-primary">
                {aiContent.proposal_title}
              </h2>
              {aiContent.executive_summary ? (
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {aiContent.executive_summary}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-primary">
                Ruang Lingkup &amp; Manfaat bagi Mitra
              </h3>
              <div className="overflow-x-auto border border-[rgba(55,53,47,0.12)]">
                <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                  <thead className="border-b border-[rgba(55,53,47,0.12)] bg-panel-muted/70 text-xs text-ink-secondary">
                    <tr>
                      <th className="w-[44%] border-r border-[rgba(55,53,47,0.1)] px-4 py-2.5 font-semibold">
                        Kebutuhan / Fokus Kerja Sama
                      </th>
                      <th className="w-[56%] px-4 py-2.5 font-semibold">
                        Solusi &amp; Manfaat
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(55,53,47,0.08)]">
                    {(aiContent.feature_benefits && aiContent.feature_benefits.length > 0
                      ? aiContent.feature_benefits
                      : aiContent.proposed_solutions.map((sol, idx) => ({
                          feature: aiContent.identified_gaps[idx] ?? `Fokus ${idx + 1}`,
                          benefit: sol,
                        }))
                    ).map((row, idx) => (
                      <tr key={`fb-${idx}`}>
                        <td className="border-r border-[rgba(55,53,47,0.08)] px-4 py-3 align-top text-ink-primary">
                          {row.feature}
                        </td>
                        <td className="px-4 py-3 align-top text-ink-secondary">{row.benefit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-primary">
                Skema Penawaran &amp; Estimasi Investasi
              </h3>
              <div className="overflow-x-auto border border-[rgba(55,53,47,0.12)]">
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <thead className="border-b border-[rgba(55,53,47,0.12)] bg-panel-muted/70 text-xs text-ink-secondary">
                    <tr>
                      <th className="w-[26%] border-r border-[rgba(55,53,47,0.1)] px-4 py-2.5 font-semibold">
                        Paket
                      </th>
                      <th className="w-[52%] border-r border-[rgba(55,53,47,0.1)] px-4 py-2.5 font-semibold">
                        Ruang Lingkup &amp; Deliverables
                      </th>
                      <th className="w-[22%] px-4 py-2.5 text-right font-semibold">
                        Estimasi Nilai
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(55,53,47,0.08)]">
                    {aiContent.packages.map((pkg) => {
                      const isRec = pkg.tier === aiContent.recommended_tier;
                      return (
                        <tr key={pkg.tier} className={isRec ? 'bg-pastel-sage/25' : undefined}>
                          <td className="border-r border-[rgba(55,53,47,0.08)] px-4 py-3 align-top">
                            <p className="font-semibold text-ink-primary">{pkg.name}</p>
                            <p className="font-mono text-xs text-ink-muted">
                              Tier {pkg.tier}
                              {isRec ? ' (Disarankan)' : ''}
                            </p>
                          </td>
                          <td className="border-r border-[rgba(55,53,47,0.08)] px-4 py-3 align-top text-xs text-ink-secondary">
                            <ul className="space-y-1">
                              {pkg.deliverables.map((item) => (
                                <li key={item}>- {item}</li>
                              ))}
                            </ul>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right align-top font-mono font-semibold tabular-nums text-ink-primary">
                            Rp {idr.format(pkg.price_idr)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
