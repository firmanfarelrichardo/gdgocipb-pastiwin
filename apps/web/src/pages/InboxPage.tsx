import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Mail,
  MessageSquare,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FeatureIcon } from '@/components/brand';
import { ApprovalStatusBadge } from '@/components/domain/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { normalizeWaUrl, useDemoData, type DemoOutreach } from '@/mocks/demoStore';

const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function InboxPage() {
  const { outreach } = useDemoData();
  const [expandedJson, setExpandedJson] = useState<Record<string, boolean>>({});

  const sentItems = useMemo(
    () => outreach.filter((item) => item.approval_status === 'SENT'),
    [outreach],
  );
  const rejectedItems = useMemo(
    () => outreach.filter((item) => item.approval_status === 'REJECTED'),
    [outreach],
  );

  const toggleJson = (id: string) => {
    setExpandedJson((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderCard = (item: DemoOutreach) => {
    const waUrl = normalizeWaUrl(item.phone, item.draft_message);
    const jsonOpen = Boolean(expandedJson[item.id]);

    return (
      <article
        key={item.id}
        className="space-y-3 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-ink-primary">
                {item.company_name}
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
            </div>
            <p className="font-mono text-[11.5px] text-ink-muted">
              {item.city}
              {item.sent_at ? ` · ${dateFmt.format(new Date(item.sent_at))}` : ''}
              {item.test_email_status ? ` · ${item.test_email_status}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.approval_status === 'SENT' ? (
              waUrl ? (
                <Button asChild size="sm" variant="secondary" className="rounded-full">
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
                  className="rounded-full"
                  disabled
                  title="Nomor telepon mitra tidak tersedia"
                >
                  <span>Tanpa Nomor</span>
                </Button>
              )
            ) : null}

            {item.sandbox_payload ? (
              <button
                type="button"
                onClick={() => toggleJson(item.id)}
                aria-expanded={jsonOpen}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-panel-muted px-3 font-mono text-xs text-ink-secondary transition-colors hover:bg-pastel-sage hover:text-rail"
              >
                <span>Payload</span>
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
            Alasan tolak: {item.rejection_note}
          </p>
        ) : null}

        {jsonOpen && item.sandbox_payload ? (
          <pre className="overflow-x-auto rounded-2xl bg-panel-muted p-4 font-mono text-xs text-ink-secondary">
            {JSON.stringify(item.sandbox_payload, null, 2)}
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

        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to="/approvals">Approval Gate</Link>
        </Button>
      </div>

      <Tabs defaultValue="sent" className="w-full min-w-0">
        <TabsList>
          <TabsTrigger value="sent">Terkirim ({sentItems.length})</TabsTrigger>
          <TabsTrigger value="rejected">Ditolak ({rejectedItems.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="sent" className="space-y-4">
          {sentItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-10 text-center text-sm text-ink-muted">
              Belum ada pengiriman tercatat.
            </div>
          ) : (
            sentItems.map(renderCard)
          )}
        </TabsContent>

        <TabsContent value="rejected" className="space-y-4">
          {rejectedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[rgba(55,53,47,0.14)] px-4 py-10 text-center text-sm text-ink-muted">
              Belum ada draf ditolak.
            </div>
          ) : (
            rejectedItems.map(renderCard)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
