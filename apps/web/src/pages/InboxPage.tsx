import {
  OutreachQueueItemSchema,
  detectPhoneType,
  type OutreachQueueItem,
} from '@temuinrekan/shared';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Mail,
  MessageSquare,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { FeatureIcon } from '@/components/brand';
import { ApprovalStatusBadge } from '@/components/domain/StatusBadge';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const OutreachListResponseSchema = z.array(OutreachQueueItemSchema);

const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function buildFallbackWaUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  if (detectPhoneType(phone) !== 'MOBILE_WA') return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0062')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  if (digits.length < 9 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.slice(0, 1200))}`;
}

function buildFallbackGmailUrl(
  email: string | null | undefined,
  subject: string | null | undefined,
  body: string,
): string | null {
  const trimmed = email?.trim();
  if (!trimmed || !trimmed.includes('@')) return null;
  const safeSubject = (subject?.trim() || 'Penawaran Kerja Sama B2B').slice(0, 180);
  const safeBody = body.trim().slice(0, 1500);
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: trimmed,
    su: safeSubject,
    body: safeBody,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function getTestEmailStatusLabel(status: unknown): {
  label: string;
  variant: 'pastelSage' | 'pastelSky' | 'plain';
} | null {
  if (status === 'SENT_VIA_RESEND') {
    return { label: 'Email Uji: Resend', variant: 'pastelSage' };
  }
  if (status === 'SIMULATED_EMAIL_LOGGED') {
    return { label: 'Email Uji: Sandbox Log', variant: 'pastelSky' };
  }
  if (status === 'SKIPPED') {
    return { label: 'Email Uji: Dilewati', variant: 'plain' };
  }
  return null;
}

export function InboxPage() {
  const { workspaceId } = useWorkspace();
  const [items, setItems] = useState<OutreachQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [expandedJson, setExpandedJson] = useState<Record<string, boolean>>({});

  const loadInbox = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/api/outreach?status=SENT,REJECTED', {
        workspaceId,
        schema: OutreachListResponseSchema,
      });
      setItems(data);
    } catch (err) {
      if (isApiClientError(err)) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Gagal memuat riwayat Sandbox Inbox.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const sentItems = useMemo(
    () => items.filter((item) => item.approval_status === 'SENT'),
    [items],
  );
  const rejectedItems = useMemo(
    () => items.filter((item) => item.approval_status === 'REJECTED'),
    [items],
  );
  const sentPagination = usePagination(sentItems, 5);
  const rejectedPagination = usePagination(rejectedItems, 5);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Sandbox Inbox"
        subtitle="Masuk 1 klik untuk memeriksa log pengiriman Sandbox, payload JSON, status email uji, serta pratinjau tautan WhatsApp."
        iconName="feature-sandbox-inbox"
      />
    );
  }

  const toggleJson = (id: string) => {
    setExpandedJson((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderCard = (item: OutreachQueueItem) => {
    const payload = item.sandbox_payload_json;
    const payloadWaUrl =
      payload && typeof payload.whatsappPreviewUrl === 'string'
        ? payload.whatsappPreviewUrl
        : null;
    const waUrl =
      payloadWaUrl ??
      buildFallbackWaUrl(
        item.lead?.whatsapp_number ?? item.lead?.phone,
        item.draft_message,
      );
    const payloadGmailUrl =
      payload && typeof payload.gmailComposeUrl === 'string'
        ? payload.gmailComposeUrl
        : null;
    const targetEmailFromPayload =
      payload && typeof payload.recipientEmail === 'string'
        ? payload.recipientEmail
        : payload && typeof payload.targetEmail === 'string'
          ? payload.targetEmail
          : null;
    const gmailUrl =
      payloadGmailUrl ??
      buildFallbackGmailUrl(
        item.lead?.email ?? targetEmailFromPayload,
        item.subject,
        item.draft_message,
      );
    const phoneType =
      (payload && typeof payload.phoneType === 'string' ? payload.phoneType : null) ??
      item.lead?.phone_type ??
      detectPhoneType(item.lead?.whatsapp_number ?? item.lead?.phone);
    const emailMeta = getTestEmailStatusLabel(payload?.testEmailStatus);
    const jsonOpen = Boolean(expandedJson[item.id]);
    const companyName = item.lead?.company_name ?? 'Mitra B2B';

    return (
      <article
        key={item.id}
        className="space-y-3 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-ink-primary">
                {companyName}
              </h2>
              <ApprovalStatusBadge status={item.approval_status} />
              <Badge
                variant={item.channel === 'WHATSAPP' ? 'pastelSage' : 'pastelSky'}
                className="text-[11px]"
              >
                {item.channel === 'WHATSAPP' ? (
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Mail className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{item.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}</span>
              </Badge>
              {emailMeta ? (
                <Badge variant={emailMeta.variant} className="text-[11px]">
                  {emailMeta.label}
                </Badge>
              ) : null}
            </div>
            <p className="font-mono text-[11.5px] text-ink-muted">
              {item.lead?.city ?? '-'}
              {item.sent_at ? ` | ${dateFmt.format(new Date(item.sent_at))}` : ''}
              {item.approved_by ? ` | Disetujui oleh ${item.approved_by}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.proposal ? (
              <Button asChild size="sm" variant="secondary" className="min-h-[38px] rounded-full sm:min-h-[34px]">
                <Link to={`/documents/${item.proposal.id}`}>
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dokumen</span>
                </Link>
              </Button>
            ) : null}

            {item.approval_status === 'SENT' ? (
              waUrl ? (
                <Button asChild size="sm" variant="secondary" className="min-h-[38px] rounded-full sm:min-h-[34px]">
                  <a href={waUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pratinjau wa.me</span>
                  </a>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="min-h-[38px] rounded-full sm:min-h-[34px]"
                  disabled
                  title="Nomor WhatsApp mitra belum tersedia"
                >
                  <span>{phoneType === 'LANDLINE' ? 'Telepon Kabel' : 'Tanpa Nomor WA'}</span>
                </Button>
              )
            ) : null}

            {item.approval_status === 'SENT' && gmailUrl ? (
              <Button asChild size="sm" variant="secondary" className="min-h-[38px] rounded-full sm:min-h-[34px]">
                <a href={gmailUrl} target="_blank" rel="noreferrer">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Gmail</span>
                </a>
              </Button>
            ) : null}

            {payload ? (
              <button
                type="button"
                onClick={() => toggleJson(item.id)}
                aria-expanded={jsonOpen}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full bg-panel-muted px-3 font-mono text-xs text-ink-secondary transition-colors hover:bg-pastel-sage hover:text-rail sm:min-h-[34px]"
              >
                <span>Payload JSON</span>
                {jsonOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>
        </div>

        {item.subject ? (
          <p className="text-sm font-medium text-ink-primary">{item.subject}</p>
        ) : null}

        <p className="whitespace-pre-line rounded-2xl bg-panel-muted p-4 text-sm leading-relaxed text-ink-secondary">
          {item.draft_message}
        </p>

        {item.rejection_note ? (
          <p className="rounded-xl bg-status-dangerBg/60 px-3 py-2 text-xs text-status-dangerText">
            Catatan penolakan: {item.rejection_note}
          </p>
        ) : null}

        {jsonOpen && payload ? (
          <pre className="overflow-x-auto rounded-2xl bg-panel-muted p-4 font-mono text-xs text-ink-secondary">
            {JSON.stringify(payload, null, 2)}
          </pre>
        ) : null}
      </article>
    );
  };

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-sandbox-inbox" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Sandbox Inbox
          </h1>
        </div>

        <Button asChild variant="secondary" size="sm" className="min-h-[40px] rounded-full sm:min-h-[36px]">
          <Link to="/approvals">Approval Gate</Link>
        </Button>
      </div>

      {error ? (
        <ErrorAlert
          title="Gagal memuat Sandbox Inbox"
          message={error.message}
          code={error.code}
          onRetry={() => void loadInbox()}
        />
      ) : null}

      {isLoading ? (
        <LoadingSkeleton label="Memuat log pengiriman Sandbox..." variant="list" count={2} />
      ) : (
        <Tabs defaultValue="sent" className="w-full min-w-0">
          <TabsList>
            <TabsTrigger value="sent">Terkirim ({sentItems.length})</TabsTrigger>
            <TabsTrigger value="rejected">Ditolak ({rejectedItems.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="sent" className="space-y-4">
            {sentItems.length === 0 ? (
              <EmptyState
                title="Belum Ada Pengiriman Tercatat"
                description="Setujui satu atau beberapa draf penawaran di Batch Approval Gate agar bukti pengiriman muncul di sini."
                primaryAction={{ label: 'Buka Batch Approval Gate', to: '/approvals' }}
              />
            ) : (
              <>
                {sentPagination.paginatedItems.map(renderCard)}
                <PaginationBar
                  currentPage={sentPagination.currentPage}
                  totalPages={sentPagination.totalPages}
                  onPageChange={sentPagination.setCurrentPage}
                />
              </>
            )}
          </TabsContent>

          <TabsContent value="rejected" className="space-y-4">
            {rejectedItems.length === 0 ? (
              <EmptyState
                title="Belum Ada Draf Ditolak"
                description="Draf yang Anda tolak tanpa revisi AI akan dicatat pada tab ini sebagai arsip audit."
                primaryAction={{ label: 'Tinjau Antrean Approval', to: '/approvals' }}
              />
            ) : (
              <>
                {rejectedPagination.paginatedItems.map(renderCard)}
                <PaginationBar
                  currentPage={rejectedPagination.currentPage}
                  totalPages={rejectedPagination.totalPages}
                  onPageChange={rejectedPagination.setCurrentPage}
                />
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
