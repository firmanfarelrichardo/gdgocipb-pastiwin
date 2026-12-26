import {
  DEFAULT_DOCX_PLACEHOLDERS,
  DEFAULT_DOCX_TEMPLATE_FILE,
  DEFAULT_PDF_TEMPLATE_FILE,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  UploadDocumentResponseSchema,
  type DocMode,
} from '@temuinrekan/shared';
import { AlertTriangle, Check, Download, FileUp, Loader2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { toast } from 'sonner';
import { FeatureIcon, type FeatureIconName } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

export interface DocumentModeValue {
  docMode: DocMode;
  uploadedDocId?: string;
  useDefaultTemplate: boolean;
  fileName?: string;
  detectedPlaceholders?: string[];
  missingPlaceholdersWarning?: boolean;
}

const DEFAULT_PLACEHOLDER_CHIPS = DEFAULT_DOCX_PLACEHOLDERS.map((key) => `{{${key}}}`);

const MODE_OPTIONS: Array<{
  id: DocMode;
  title: string;
  chip: string;
  icon: FeatureIconName;
}> = [
  { id: 'UPLOADED_PDF', title: 'PDF Jadi', chip: 'Tier 0', icon: 'doc-uploaded-pdf' },
  { id: 'FILLED_DOCX', title: 'Template .docx', chip: 'AI Auto-Fill', icon: 'doc-filled-docx' },
  { id: 'AI_PDF', title: 'Proposal AI', chip: 'React-PDF', icon: 'doc-ai-pdf' },
];

function formatPlaceholderChip(raw: string): string {
  const clean = raw.replace(/^\{\{|\}\}$/g, '').trim();
  return `{{${clean}}}`;
}

export function DocumentModePicker({
  value,
  onChange,
}: {
  value: DocumentModeValue;
  onChange: (next: DocumentModeValue) => void;
}) {
  const { workspaceId } = useWorkspace();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [noPlaceholderDialogOpen, setNoPlaceholderDialogOpen] = useState(false);

  const selectMode = (mode: DocMode) => {
    if (mode === 'FILLED_DOCX') {
      onChange({
        docMode: mode,
        uploadedDocId: undefined,
        useDefaultTemplate: true,
        fileName: DEFAULT_DOCX_TEMPLATE_FILE,
        detectedPlaceholders: DEFAULT_PLACEHOLDER_CHIPS,
        missingPlaceholdersWarning: false,
      });
    } else if (mode === 'UPLOADED_PDF') {
      onChange({
        docMode: mode,
        uploadedDocId: undefined,
        useDefaultTemplate: true,
        fileName: DEFAULT_PDF_TEMPLATE_FILE,
        detectedPlaceholders: undefined,
        missingPlaceholdersWarning: false,
      });
    } else {
      onChange({
        docMode: mode,
        uploadedDocId: undefined,
        useDefaultTemplate: false,
        fileName: undefined,
        detectedPlaceholders: undefined,
        missingPlaceholdersWarning: false,
      });
    }
  };

  const uploadFile = async (file: File) => {
    const expectedExt = value.docMode === 'FILLED_DOCX' ? '.docx' : '.pdf';
    if (!file.name.toLowerCase().endsWith(expectedExt)) {
      toast.error(`Format tidak cocok. Unggah berkas ${expectedExt} untuk mode ini.`);
      return;
    }
    if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
      toast.error('Ukuran berkas melebihi batas maksimal 5 MB.');
      return;
    }
    if (!workspaceId) {
      toast.error('Masuk ke sesi workspace terlebih dahulu sebelum mengunggah berkas.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setIsUploading(true);
    try {
      const uploaded = await apiFetch('/api/documents/upload', {
        method: 'POST',
        workspaceId,
        body: formData,
        schema: UploadDocumentResponseSchema,
      });

      const formattedPlaceholders = uploaded.detectedPlaceholders.map(formatPlaceholderChip);
      const missingPlaceholders =
        uploaded.docType === 'FILLED_DOCX' && formattedPlaceholders.length === 0;

      onChange({
        docMode: uploaded.docType,
        uploadedDocId: uploaded.uploadedDocId,
        useDefaultTemplate: false,
        fileName: uploaded.fileName,
        detectedPlaceholders:
          uploaded.docType === 'FILLED_DOCX' ? formattedPlaceholders : undefined,
        missingPlaceholdersWarning: missingPlaceholders,
      });

      if (missingPlaceholders) {
        setNoPlaceholderDialogOpen(true);
        toast.warning('Template .docx terunggah, tetapi tidak ditemukan variabel {{...}}.');
      } else if (uploaded.docType === 'FILLED_DOCX') {
        toast.success(
          `Template ${uploaded.fileName} terunggah (${formattedPlaceholders.length} variabel terdeteksi).`,
        );
      } else {
        toast.success(`Berkas PDF ${uploaded.fileName} berhasil diunggah.`);
      }
    } catch (err) {
      toast.error(
        isApiClientError(err) ? err.message : 'Gagal mengunggah berkas dokumen ke server.',
      );
    } finally {
      setIsUploading(false);
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isUploading) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const sampleHref =
    value.docMode === 'FILLED_DOCX'
      ? `/templates/${DEFAULT_DOCX_TEMPLATE_FILE}`
      : `/templates/${DEFAULT_PDF_TEMPLATE_FILE}`;

  const sampleFileName =
    value.docMode === 'FILLED_DOCX'
      ? DEFAULT_DOCX_TEMPLATE_FILE
      : DEFAULT_PDF_TEMPLATE_FILE;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {MODE_OPTIONS.map((option) => {
          const active = value.docMode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => selectMode(option.id)}
              aria-pressed={active}
              className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                active
                  ? 'border-primary bg-pastel-sage/60 shadow-surface-1'
                  : 'border-[rgba(55,53,47,0.09)] bg-white hover:bg-panel-muted'
              }`}
            >
              <FeatureIcon name={option.icon} size={24} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-primary">{option.title}</p>
                <span className="font-mono text-[11px] text-ink-muted">{option.chip}</span>
              </div>
              {active ? (
                <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      {value.docMode !== 'AI_PDF' ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border p-3.5 transition-colors ${
            isDragging
              ? 'border-primary bg-pastel-sage/50'
              : 'border-[rgba(55,53,47,0.1)] bg-panel-muted/75'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <FileUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate font-mono font-medium text-ink-primary">
                {value.fileName ?? 'Belum ada berkas'}
              </span>
              {value.useDefaultTemplate ? (
                <Badge variant="pastelSage" className="text-[11px]">
                  Template Bawaan
                </Badge>
              ) : value.uploadedDocId ? (
                <Badge variant="pastelSky" className="text-[11px]">
                  Terunggah
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!value.useDefaultTemplate ? (
                <button
                  type="button"
                  onClick={() => selectMode(value.docMode)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-[rgba(55,53,47,0.12)] bg-white px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-panel-muted hover:text-ink-primary sm:min-h-[34px]"
                >
                  Pakai Bawaan
                </button>
              ) : null}

              <a
                href={sampleHref}
                download={sampleFileName}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[rgba(55,53,47,0.12)] bg-white px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-panel-muted hover:text-ink-primary sm:min-h-[34px]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh Contoh</span>
              </a>

              <input
                ref={fileRef}
                type="file"
                accept={value.docMode === 'FILLED_DOCX' ? '.docx' : '.pdf'}
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Unggah berkas dokumen"
              />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium text-ink-primary shadow-surface-1 transition-colors hover:bg-rail hover:text-white disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[34px]"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Mengunggah...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unggah {value.docMode === 'FILLED_DOCX' ? '.docx' : '.pdf'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="mt-2 text-[11.5px] text-ink-muted">
            Seret berkas ke area ini atau klik tombol unggah (format{' '}
            {value.docMode === 'FILLED_DOCX' ? '.docx' : '.pdf'}, maks. 5 MB).
          </p>

          {value.docMode === 'FILLED_DOCX' &&
          value.detectedPlaceholders &&
          value.detectedPlaceholders.length > 0 ? (
            <div className="mt-2.5 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {value.detectedPlaceholders.map((ph) => (
                  <span
                    key={ph}
                    className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] text-primary-hover shadow-surface-1"
                  >
                    {formatPlaceholderChip(ph)}
                  </span>
                ))}
              </div>
              <p className="text-[11.5px] leading-relaxed text-ink-secondary">
                AI akan mengisi seluruh placeholder di atas secara personal menggunakan data hasil riset perusahaan target dan Konteks Bisnis AI pada Settings.
              </p>
            </div>
          ) : null}

          {value.missingPlaceholdersWarning ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-pastel-butter/80 px-3 py-2 text-xs text-[#5C430B]">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tidak ada variabel {'{{...}}'} pada dokumen .docx ini.</span>
              </span>
              <button
                type="button"
                onClick={() => setNoPlaceholderDialogOpen(true)}
                className="cursor-pointer font-semibold underline"
              >
                Lihat Opsi
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-panel-muted/60 px-3.5 py-2.5 text-xs text-ink-secondary">
          AI akan menyusun proposal PDF bermerek bisnis Anda dari gabungan hasil audit mitra dan Konteks Bisnis AI pada Settings, lengkap dengan 3 opsi paket (Basic, Pro, Enterprise).
        </p>
      )}

      <Dialog open={noPlaceholderDialogOpen} onOpenChange={setNoPlaceholderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Template .docx Tanpa Variabel Placeholder</DialogTitle>
            <DialogDescription>
              Berkas <strong>{value.fileName}</strong> tidak memuat variabel seperti{' '}
              <code className="font-mono">{'{{nama_mitra}}'}</code>. Tanpa placeholder, dokumen akan dipakai apa adanya tanpa isian personal per mitra.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm">
              <a href={`/templates/${DEFAULT_DOCX_TEMPLATE_FILE}`} download={DEFAULT_DOCX_TEMPLATE_FILE}>
                Unduh Contoh .docx
              </a>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setNoPlaceholderDialogOpen(false);
                selectMode('UPLOADED_PDF');
              }}
            >
              Pindah ke PDF Jadi
            </Button>
            <DialogClose asChild>
              <Button type="button" size="sm">
                Tetap Lanjutkan
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
