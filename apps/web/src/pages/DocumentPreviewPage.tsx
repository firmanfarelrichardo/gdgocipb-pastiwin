import { ArrowLeft, CheckCircle2, Download } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand';
import { DocModeBadge } from '@/components/domain/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useDemoData } from '@/mocks/demoStore';

const idr = new Intl.NumberFormat('id-ID');

export function DocumentPreviewPage() {
  const { id } = useParams();
  const { proposals } = useDemoData();
  const doc = proposals.find((item) => item.id === id) ?? proposals[0];

  if (!doc) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-2xl font-medium">Dokumen tidak ditemukan</h1>
        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to="/documents">Kembali ke Library</Link>
        </Button>
      </div>
    );
  }

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Berkas ${doc.file_name} diunduh.`);
  };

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
              {doc.company_name}
            </h1>
            <DocModeBadge mode={doc.doc_mode} />
          </div>
          <p className="font-mono text-xs text-ink-muted">{doc.file_name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="secondary" size="sm" className="rounded-full">
            <Link to={`/leads/${doc.lead_id}`}>Detail Mitra</Link>
          </Button>
          <Button type="button" size="sm" className="rounded-full px-4" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </Button>
        </div>
      </div>

      {/* Tactile Editorial Paper Document Sheet */}
      <div className="mx-auto max-w-4xl rounded-[24px] border border-[rgba(55,53,47,0.1)] bg-white p-6 shadow-surface-2 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(55,53,47,0.08)] pb-5">
          <BrandLogo size="sm" />
          <span className="font-mono text-xs text-ink-muted">{doc.doc_mode}</span>
        </div>

        {/* Mode 2: Filled .docx variables */}
        {doc.doc_mode === 'FILLED_DOCX' && doc.template_variables ? (
          <div className="mt-6 space-y-6">
            <h2 className="font-serif text-xl font-medium text-ink-primary">
              Surat Permohonan Kerja Sama B2B
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.entries(doc.template_variables).map(([key, value]) => (
                <div key={key} className="rounded-2xl bg-panel-muted p-3.5">
                  <code className="font-mono text-[11px] font-medium text-primary-hover">
                    {`{{${key}}}`}
                  </code>
                  <p className="mt-1 text-sm text-ink-primary">{value}</p>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-3 text-sm leading-relaxed text-ink-secondary">
              <p>
                Kepada Yth. <strong className="text-ink-primary">{doc.template_variables.nama_mitra}</strong>,
                <br />
                {doc.template_variables.alamat_mitra}
              </p>
              <p>
                Melalui surat ini, kami dari{' '}
                <strong className="text-ink-primary">{doc.template_variables.nama_pengirim}</strong>{' '}
                mengajukan penjajakan kerja sama suplai resmi. {doc.template_variables.alasan_kecocokan}
              </p>
              <p className="font-mono text-xs text-ink-muted">
                Lampung, {doc.template_variables.tanggal}
              </p>
            </div>
          </div>
        ) : null}

        {/* Mode 3: AI Generated Proposal PDF */}
        {doc.doc_mode === 'AI_PDF' && doc.ai_content ? (
          <div className="mt-6 space-y-6">
            <h2 className="font-serif text-2xl font-medium text-ink-primary">
              {doc.ai_content.proposal_title}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-pastel-butter/45 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5C430B]">
                  Temuan Audit
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-primary">
                  {doc.ai_content.identified_gaps.map((gap) => (
                    <li key={gap}>· {gap}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-pastel-sage/65 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1E4B35]">
                  Solusi Diusulkan
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-primary">
                  {doc.ai_content.proposed_solutions.map((sol) => (
                    <li key={sol}>· {sol}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {doc.ai_content.packages.map((pkg) => {
                const isRec = pkg.tier === doc.ai_content?.recommended_tier;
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
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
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
              Lampiran PDF Unggahan (Tier 0)
            </h2>
            <div className="rounded-2xl bg-panel-muted p-5 text-sm leading-relaxed text-ink-secondary">
              {doc.extracted_summary ?? 'Ringkasan teks PDF diekstrak secara deterministik.'}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
