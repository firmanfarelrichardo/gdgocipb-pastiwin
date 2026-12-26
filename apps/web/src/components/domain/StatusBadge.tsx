import type {
  ApprovalStatus,
  DataSource,
  DocMode,
  LeadStatus,
  RunStatus,
} from '@temuinrekan/shared';
import { Badge } from '@/components/ui/badge';

const LEAD_STATUS_MAP: Record<
  LeadStatus,
  {
    label: string;
    variant: 'plain' | 'pastelSage' | 'danger' | 'pastelSky' | 'pastelLavender';
  }
> = {
  NEW: { label: 'Baru', variant: 'plain' },
  QUALIFIED: { label: 'Lolos', variant: 'pastelSage' },
  DISQUALIFIED: { label: 'Gugur', variant: 'danger' },
  DOC_READY: { label: 'Dokumen Siap', variant: 'pastelSky' },
  CONTACTED: { label: 'Dihubungi', variant: 'pastelLavender' },
  FAILED: { label: 'Gagal', variant: 'danger' },
};

const RUN_STATUS_MAP: Record<RunStatus, { label: string; dot: string; text: string }> = {
  RUNNING: { label: 'Berjalan', dot: 'bg-status-infoText', text: 'text-status-infoText' },
  COMPLETED: { label: 'Selesai', dot: 'bg-status-routeText', text: 'text-status-routeText' },
  PARTIAL_SUCCESS: {
    label: 'Parsial',
    dot: 'bg-status-cautionText',
    text: 'text-status-cautionText',
  },
  FAILED: { label: 'Gagal', dot: 'bg-status-dangerText', text: 'text-status-dangerText' },
};

const DOC_MODE_MAP: Record<
  DocMode,
  { label: string; variant: 'pastelSky' | 'pastelLavender' | 'pastelButter' }
> = {
  UPLOADED_PDF: { label: 'PDF Jadi', variant: 'pastelSky' },
  FILLED_DOCX: { label: 'Auto-Fill .docx', variant: 'pastelLavender' },
  AI_PDF: { label: 'AI Proposal PDF', variant: 'pastelButter' },
};

const SOURCE_MAP: Record<
  DataSource,
  { label: string; variant: 'pastelSky' | 'pastelButter' | 'plain' }
> = {
  GOOGLE_PLACES: { label: 'Google Places', variant: 'pastelSky' },
  SIMULATED_FALLBACK: { label: 'Direktori Demo', variant: 'pastelButter' },
  CUSTOM_INPUT: { label: 'Input Kustom', variant: 'plain' },
};

const APPROVAL_MAP: Record<
  ApprovalStatus,
  { label: string; variant: 'pastelButter' | 'pastelSky' | 'pastelSage' | 'danger' }
> = {
  PENDING_APPROVAL: { label: 'Menunggu', variant: 'pastelButter' },
  APPROVED: { label: 'Disetujui', variant: 'pastelSky' },
  SENT: { label: 'Terkirim', variant: 'pastelSage' },
  REJECTED: { label: 'Ditolak', variant: 'danger' },
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const meta = LEAD_STATUS_MAP[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function RunStatusDot({ status }: { status: RunStatus }) {
  const meta = RUN_STATUS_MAP[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}>
      <span
        className={`h-2 w-2 rounded-full ${meta.dot} ${status === 'RUNNING' ? 'animate-pulse' : ''}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function DocModeBadge({ mode }: { mode: DocMode }) {
  const meta = DOC_MODE_MAP[mode];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function DataSourceBadge({ source }: { source: DataSource }) {
  const meta = SOURCE_MAP[source];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const meta = APPROVAL_MAP[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
