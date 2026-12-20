import { AlertTriangle, Check, Upload } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { FeatureIcon, type FeatureIconName } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import type { DocMode } from '@/mocks/demoStore';

export interface DocumentModeValue {
  docMode: DocMode;
  useDefaultTemplate: boolean;
  fileName?: string;
  detectedPlaceholders?: string[];
  missingPlaceholdersWarning?: boolean;
}

const DEFAULT_PLACEHOLDERS = [
  '{{nama_mitra}}',
  '{{alamat_mitra}}',
  '{{alasan_kecocokan}}',
  '{{tanggal}}',
  '{{nama_pengirim}}',
];

const MODE_OPTIONS: Array<{
  id: DocMode;
  title: string;
  chip: string;
  icon: FeatureIconName;
}> = [
  { id: 'UPLOADED_PDF', title: 'PDF Jadi', chip: 'Tier 0', icon: 'doc-uploaded-pdf' },
  { id: 'FILLED_DOCX', title: 'Template .docx', chip: 'Auto-Fill', icon: 'doc-filled-docx' },
  { id: 'AI_PDF', title: 'Proposal AI', chip: 'React-PDF', icon: 'doc-ai-pdf' },
];

export function DocumentModePicker({
  value,
  onChange,
}: {
  value: DocumentModeValue;
  onChange: (next: DocumentModeValue) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const selectMode = (mode: DocMode) => {
    if (mode === 'FILLED_DOCX') {
      onChange({
        docMode: mode,
        useDefaultTemplate: true,
        fileName: 'template_kerjasama_apotek.docx',
        detectedPlaceholders: DEFAULT_PLACEHOLDERS,
        missingPlaceholdersWarning: false,
      });
    } else if (mode === 'UPLOADED_PDF') {
      onChange({
        docMode: mode,
        useDefaultTemplate: true,
        fileName: 'profil_apotek_contoh.pdf',
      });
    } else {
      onChange({ docMode: mode, useDefaultTemplate: false });
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (value.docMode === 'FILLED_DOCX') {
      const hasVarHint = !/polos|plain/i.test(file.name);
      onChange({
        docMode: 'FILLED_DOCX',
        useDefaultTemplate: false,
        fileName: file.name,
        detectedPlaceholders: hasVarHint ? DEFAULT_PLACEHOLDERS : [],
        missingPlaceholdersWarning: !hasVarHint,
      });
    } else {
      onChange({
        docMode: 'UPLOADED_PDF',
        useDefaultTemplate: false,
        fileName: file.name,
      });
    }
  };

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
              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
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
              {active ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      {value.docMode !== 'AI_PDF' ? (
        <div className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-panel-muted/75 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="truncate font-mono font-medium text-ink-primary">
                {value.fileName ?? 'Belum ada berkas'}
              </span>
              {value.useDefaultTemplate ? (
                <Badge variant="pastelSage" className="text-[11px]">
                  Bawaan
                </Badge>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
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
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-ink-primary shadow-surface-1 transition-colors hover:bg-rail hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unggah {value.docMode === 'FILLED_DOCX' ? '.docx' : '.pdf'}</span>
              </button>
            </div>
          </div>

          {value.docMode === 'FILLED_DOCX' && value.detectedPlaceholders && value.detectedPlaceholders.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {value.detectedPlaceholders.map((ph) => (
                <span
                  key={ph}
                  className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] text-primary-hover shadow-surface-1"
                >
                  {ph}
                </span>
              ))}
            </div>
          ) : null}

          {value.missingPlaceholdersWarning ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-pastel-butter/80 px-3 py-2 text-xs text-[#5C430B]">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tidak ada variabel {'{{...}}'}.</span>
              </span>
              <button
                type="button"
                onClick={() => selectMode('UPLOADED_PDF')}
                className="font-semibold underline"
              >
                Pindah ke PDF Jadi
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
