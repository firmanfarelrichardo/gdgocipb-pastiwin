import {
  ApproveOutreachResponseSchema,
  MAX_OUTREACH_REVISIONS,
  OutreachQueueItemSchema,
  RejectOutreachResponseSchema,
  detectPhoneType,
  type ApproveResultItem,
  type EmailTargetMode,
  type OutreachQueueItem,
} from '@temuinrekan/shared';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { FeatureIcon } from '@/components/brand';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const OutreachListResponseSchema = z.array(OutreachQueueItemSchema);

interface ApprovedActionSummary {
  id: string;
  companyName: string;
  channel: OutreachQueueItem['channel'];
  result: ApproveResultItem;
}

function getEffectivePhoneType(item: OutreachQueueItem) {
  return (
    item.lead?.phone_type ??
    detectPhoneType(item.lead?.whatsapp_number ?? item.lead?.phone ?? item.lead?.office_phone)
  );
}

export function ApprovalsPage() {
  const { workspaceId, workspace, refreshPendingCount } = useWorkspace();
  const [pendingItems, setPendingItems] = useState<OutreachQueueItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [pageError, setPageError] = useState<{ message: string; code?: string } | null>(null);
  const [actionError, setActionError] = useState<{ message: string; code?: string } | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [emailTargetMode, setEmailTargetMode] = useState<EmailTargetMode>('SKIP');

  const [subjectDraft, setSubjectDraft] = useState<string>('');
  const [messageDraft, setMessageDraft] = useState<string>('');

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isRejecting, setIsRejecting] = useState<boolean>(false);

  // Inline contact editor dialog
  const [contactDialogOpen, setContactDialogOpen] = useState<boolean>(false);
  const [contactWaDraft, setContactWaDraft] = useState<string>('');
  const [contactEmailDraft, setContactEmailDraft] = useState<string>('');
  const [contactPicDraft, setContactPicDraft] = useState<string>('');
  const [contactOfficeDraft, setContactOfficeDraft] = useState<string>('');
  const [isSavingContact, setIsSavingContact] = useState<boolean>(false);

  // Post-approve quick action dialog (wa.me + mailto:)
  const [approvedDialogOpen, setApprovedDialogOpen] = useState<boolean>(false);
  const [approvedActions, setApprovedActions] = useState<ApprovedActionSummary[]>([]);

  const [batchDialogOpen, setBatchDialogOpen] = useState<boolean>(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState<boolean>(false);
  const [rejectionNote, setRejectionNote] = useState<string>('');
  const [regenerateWithAi, setRegenerateWithAi] = useState<boolean>(true);
  const queuePagination = usePagination(pendingItems, 6);

  const loadPendingQueue = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    setPageError(null);
    try {
      const items = await apiFetch('/api/outreach?status=PENDING_APPROVAL', {
        workspaceId,
        schema: OutreachListResponseSchema,
      });
      setPendingItems(items);
    } catch (err) {
      if (isApiClientError(err)) {
        setPageError({ message: err.message, code: err.code });
      } else {
        setPageError({ message: 'Gagal memuat antrean Batch Approval Gate.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadPendingQueue();
  }, [loadPendingQueue]);

  const activeItem =
    pendingItems.find((item) => item.id === activeId) ?? pendingItems[0] ?? null;

  useEffect(() => {
    if (activeItem && activeItem.id !== activeId) {
      setActiveId(activeItem.id);
    }
  }, [activeId, activeItem]);

  useEffect(() => {
    setSubjectDraft(activeItem?.subject ?? '');
    setMessageDraft(activeItem?.draft_message ?? '');
  }, [activeItem?.id, activeItem?.subject, activeItem?.draft_message]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => pendingItems.some((item) => item.id === id)));
  }, [pendingItems]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Batch Approval Gate"
        subtitle="Masuk 1 klik untuk meninjau, melengkapi kontak WA/Email, merevisi, atau menyetujui pesan penawaran B2B secara batch sebelum dikirim."
        iconName="feature-approval-gate"
      />
    );
  }

  const allSelected = pendingItems.length > 0 && selectedIds.length === pendingItems.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingItems.map((item) => item.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const isDirty =
    activeItem !== null &&
    (messageDraft !== activeItem.draft_message ||
      (activeItem.channel === 'EMAIL' && subjectDraft !== (activeItem.subject ?? '')));

  const openContactEditor = (item: OutreachQueueItem) => {
    setContactWaDraft(item.lead?.whatsapp_number ?? '');
    setContactEmailDraft(item.lead?.email ?? '');
    setContactPicDraft(item.lead?.pic_name ?? '');
    setContactOfficeDraft(item.lead?.office_phone ?? item.lead?.phone ?? '');
    setContactDialogOpen(true);
  };

  const handleSaveContact = async () => {
    if (!activeItem) return;
    setIsSavingContact(true);
    try {
      const updated = await apiFetch(
        `/api/outreach/${encodeURIComponent(activeItem.id)}/contact`,
        {
          method: 'PATCH',
          workspaceId,
          body: {
            whatsapp_number: contactWaDraft.trim() || null,
            email: contactEmailDraft.trim() || null,
            pic_name: contactPicDraft.trim() || null,
            office_phone: contactOfficeDraft.trim() || null,
          },
          schema: OutreachQueueItemSchema,
        },
      );

      setPendingItems((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? updated
            : item.lead_id === updated.lead_id
              ? { ...item, lead: updated.lead }
              : item,
        ),
      );
      setContactDialogOpen(false);
      toast.success('Kontak mitra berhasil diperbarui.');
    } catch (err) {
      toast.error(
        isApiClientError(err) ? err.message : 'Gagal memperbarui kontak mitra.',
      );
    } finally {
      setIsSavingContact(false);
    }
  };

  const handleSaveManualEdit = async (): Promise<boolean> => {
    if (!activeItem) return false;
    if (messageDraft.trim().length < 10) {
      toast.error('Isi pesan minimal 10 karakter.');
      return false;
    }

    setIsSaving(true);
    setActionError(null);
    try {
      const updated = await apiFetch(`/api/outreach/${encodeURIComponent(activeItem.id)}`, {
        method: 'PATCH',
        workspaceId,
        body: {
          draft_message: messageDraft.trim(),
          subject: activeItem.channel === 'EMAIL' ? subjectDraft.trim() || null : null,
        },
        schema: OutreachQueueItemSchema,
      });

      setPendingItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success('Perubahan draf disimpan.');
      return true;
    } catch (err) {
      if (isApiClientError(err) && err.isAlreadyProcessed) {
        toast.info('Draf ini sudah diproses sebelumnya. Antrean diperbarui.');
        await Promise.all([loadPendingQueue(), refreshPendingCount()]);
      } else {
        const msg = isApiClientError(err) ? err.message : 'Gagal menyimpan perubahan draf.';
        toast.error(msg);
      }
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveSingle = async () => {
    if (!activeItem || isApproving) return;
    if (isDirty) {
      const saved = await handleSaveManualEdit();
      if (!saved) return;
    }

    setIsApproving(true);
    setActionError(null);
    try {
      const result = await apiFetch(
        `/api/outreach/${encodeURIComponent(activeItem.id)}/approve`,
        {
          method: 'POST',
          workspaceId,
          body: {
            sendToTestEmail: emailTargetMode === 'TEST_EMAIL',
            emailTargetMode,
          },
          schema: ApproveOutreachResponseSchema,
        },
      );

      const first = result.results[0];
      if (first) {
        setApprovedActions([
          {
            id: first.id,
            companyName: activeItem.lead?.company_name ?? 'Mitra B2B',
            channel: activeItem.channel,
            result: first,
          },
        ]);
        setApprovedDialogOpen(true);
      }

      toast.success(
        `Penawaran untuk ${activeItem.lead?.company_name ?? 'mitra'} disetujui dan siap dikirim.`,
      );
      await Promise.all([loadPendingQueue(), refreshPendingCount()]);
    } catch (err) {
      if (isApiClientError(err) && err.isAlreadyProcessed) {
        toast.info('Draf ini sudah disetujui atau ditolak sebelumnya. Antrean diperbarui.');
        await Promise.all([loadPendingQueue(), refreshPendingCount()]);
      } else {
        const msg = isApiClientError(err) ? err.message : 'Gagal menyetujui draf penawaran.';
        toast.error(msg);
      }
    } finally {
      setIsApproving(false);
    }
  };

  const handleApproveBatch = async () => {
    if (selectedIds.length === 0 || isApproving) return;
    const itemLookup = new Map(pendingItems.map((it) => [it.id, it]));

    setIsApproving(true);
    setActionError(null);
    try {
      const result = await apiFetch('/api/outreach/batch-approve', {
        method: 'POST',
        workspaceId,
        body: {
          outreachIds: selectedIds,
          sendToTestEmail: emailTargetMode === 'TEST_EMAIL',
          emailTargetMode,
        },
        schema: ApproveOutreachResponseSchema,
      });

      setBatchDialogOpen(false);
      setSelectedIds([]);

      if (result.results.length > 0) {
        setApprovedActions(
          result.results.map((r) => {
            const orig = itemLookup.get(r.id);
            return {
              id: r.id,
              companyName: orig?.lead?.company_name ?? 'Mitra B2B',
              channel: orig?.channel ?? 'WHATSAPP',
              result: r,
            };
          }),
        );
        setApprovedDialogOpen(true);
      }

      if (result.skippedCount > 0) {
        toast.info(
          `${result.processedCount} draf disetujui, ${result.skippedCount} draf dilewati karena sudah diproses.`,
        );
      } else {
        toast.success(`${result.processedCount} penawaran disetujui dan siap dikirim.`);
      }
      await Promise.all([loadPendingQueue(), refreshPendingCount()]);
    } catch (err) {
      const msg = isApiClientError(err) ? err.message : 'Gagal memproses batch approval.';
      toast.error(msg);
    } finally {
      setIsApproving(false);
    }
  };

  const handleRejectSubmit = async () => {
    if (!activeItem || isRejecting) return;
    if (rejectionNote.trim().length < 5) {
      toast.error('Tulis catatan perbaikan minimal 5 karakter.');
      return;
    }

    const canRegenerate =
      regenerateWithAi && activeItem.revision_count < MAX_OUTREACH_REVISIONS;

    setIsRejecting(true);
    setActionError(null);
    try {
      const res = await apiFetch(
        `/api/outreach/${encodeURIComponent(activeItem.id)}/reject`,
        {
          method: 'POST',
          workspaceId,
          body: {
            rejectionNote: rejectionNote.trim(),
            regenerate: canRegenerate,
          },
          schema: RejectOutreachResponseSchema,
        },
      );

      setRejectionNote('');
      setRejectDialogOpen(false);

      if (res.status === 'REGENERATED') {
        setPendingItems((prev) =>
          prev.map((item) =>
            item.id === activeItem.id
              ? {
                  ...item,
                  subject: res.subject,
                  draft_message: res.draft_message,
                  revision_count: res.revision_count,
                  rejection_note: rejectionNote.trim(),
                }
              : item,
          ),
        );
        toast.success(
          `Draf berhasil direvisi AI (${res.revision_count}/${MAX_OUTREACH_REVISIONS}).`,
        );
      } else {
        toast.success('Draf ditolak dan dipindahkan ke Sandbox Inbox.');
        await Promise.all([loadPendingQueue(), refreshPendingCount()]);
      }
    } catch (err) {
      if (isApiClientError(err)) {
        if (err.isAlreadyProcessed) {
          setRejectDialogOpen(false);
          toast.info('Draf ini sudah diproses sebelumnya. Antrean diperbarui.');
          await Promise.all([loadPendingQueue(), refreshPendingCount()]);
        } else if (err.isByokInvalidKey) {
          setRejectDialogOpen(false);
          setActionError({ message: err.message, code: err.code });
        } else {
          toast.error(err.message);
        }
      } else {
        toast.error('Gagal memproses penolakan draf.');
      }
    } finally {
      setIsRejecting(false);
    }
  };

  const activePhoneType = activeItem ? getEffectivePhoneType(activeItem) : 'MISSING';

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-approval-gate" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Batch Approval Gate
          </h1>
          <Badge
            variant={pendingItems.length > 0 ? 'pastelButter' : 'pastelSage'}
            className="font-mono"
          >
            {pendingItems.length}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[rgba(55,53,47,0.1)] bg-white p-1 text-xs"
            role="group"
            aria-label="Mode pengiriman email Resend"
          >
            <span className="px-2 text-[11px] font-medium text-ink-muted">Resend:</span>
            {(
              [
                { id: 'SKIP', label: 'Lewati' },
                { id: 'TEST_EMAIL', label: 'Test Email' },
                { id: 'LEAD_EMAIL', label: 'Email Mitra' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={emailTargetMode === opt.id}
                onClick={() => setEmailTargetMode(opt.id)}
                title={
                  opt.id === 'TEST_EMAIL'
                    ? workspace?.test_email
                      ? `Kirim salinan uji ke ${workspace.test_email}`
                      : 'Atur test_email di Settings terlebih dahulu'
                    : opt.id === 'LEAD_EMAIL'
                      ? 'Kirim ke email mitra yang diinput manual oleh Anda'
                      : 'Hanya catat di Sandbox & sediakan tombol WhatsApp / Gmail'
                }
                className={`min-h-[32px] cursor-pointer rounded-full px-3 text-[11.5px] font-medium transition-colors ${
                  emailTargetMode === opt.id
                    ? 'bg-rail text-white'
                    : 'text-ink-secondary hover:bg-panel-muted hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button asChild variant="secondary" size="sm" className="min-h-[38px] rounded-full">
            <Link to="/inbox">Sandbox Inbox</Link>
          </Button>
        </div>
      </div>

      {pageError ? (
        <ErrorAlert
          title="Gagal memuat antrean persetujuan"
          message={pageError.message}
          code={pageError.code}
          onRetry={() => void loadPendingQueue()}
        />
      ) : null}

      {actionError ? (
        <ErrorAlert
          title="Aksi revisi AI terhenti"
          message={actionError.message}
          code={actionError.code}
          onSwitchedToSystemAi={() => setActionError(null)}
        />
      ) : null}

      {/* Floating Batch Action Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rail px-4 py-3 text-white shadow-surface-2"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold">
                {selectedIds.length} draf dipilih
              </span>
              <span className="text-xs text-rail-muted">
                Mode Email:{' '}
                {emailTargetMode === 'TEST_EMAIL'
                  ? `Test Email (${workspace?.test_email ?? 'belum diatur'})`
                  : emailTargetMode === 'LEAD_EMAIL'
                    ? 'Email Mitra Manual'
                    : 'Sandbox + WhatsApp / Gmail'}
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={isApproving}
              className="min-h-[40px] rounded-full bg-white text-rail shadow-none hover:bg-pastel-sage hover:text-rail sm:min-h-[36px]"
              onClick={() => setBatchDialogOpen(true)}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Approve &amp; Kirim Terpilih ({selectedIds.length})</span>
            </Button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {isLoading ? (
        <LoadingSkeleton label="Memuat antrean draf penawaran..." variant="split" count={3} />
      ) : pendingItems.length === 0 ? (
        <EmptyState
          showIllustration
          title="Antrean Persetujuan Kosong"
          description="Semua draf penawaran sudah diproses. Buat dokumen & draf baru dari mitra pilihan Anda melalui Document Studio."
          primaryAction={{ label: 'Buka Document Studio', to: '/documents?tab=create' }}
          secondaryAction={{ label: 'Buka Sandbox Inbox', to: '/inbox' }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Queue */}
          <div className="min-w-0 space-y-3 xl:col-span-5">
            <div className="flex items-center justify-between rounded-2xl bg-panel-muted px-4 py-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink-primary">
                <Checkbox checked={allSelected} onCheckedChange={toggleSelectAll} />
                <span>Pilih Semua ({pendingItems.length})</span>
              </label>
              <span className="font-mono text-[11px] text-ink-muted">PENDING_APPROVAL</span>
            </div>

            <div className="space-y-2.5">
              {queuePagination.paginatedItems.map((item) => {
                const isActive = activeItem?.id === item.id;
                const checked = selectedIds.includes(item.id);
                const companyName = item.lead?.company_name ?? 'Mitra B2B';
                const phoneType = getEffectivePhoneType(item);

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 rounded-2xl border p-4 transition-all ${
                      isActive
                        ? 'border-primary bg-pastel-sage/40 shadow-surface-1'
                        : 'border-[rgba(55,53,47,0.08)] bg-white hover:bg-panel-muted/70'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleSelectOne(item.id)}
                      aria-label={`Pilih ${companyName}`}
                      className="mt-1"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveId(item.id)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {companyName}
                        </span>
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
                      <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                        {item.draft_message}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-ink-muted">
                        <span>{item.lead?.city ?? '-'}</span>
                        <span>|</span>
                        {item.channel === 'WHATSAPP' ? (
                          <span
                            className={
                              phoneType === 'MOBILE_WA'
                                ? 'text-primary'
                                : 'font-semibold text-[#8A5A00]'
                            }
                          >
                            {phoneType === 'MOBILE_WA'
                              ? 'Siap WA'
                              : phoneType === 'LANDLINE'
                                ? 'Telepon Kabel'
                                : 'Tanpa WA'}
                          </span>
                        ) : (
                          <span
                            className={
                              item.lead?.email
                                ? 'text-primary'
                                : 'font-semibold text-[#8A5A00]'
                            }
                          >
                            {item.lead?.email ? 'Email Ada' : 'Belum Ada Email'}
                          </span>
                        )}
                        <span>|</span>
                        <span>
                          Revisi {item.revision_count}/{MAX_OUTREACH_REVISIONS}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
              <PaginationBar
                currentPage={queuePagination.currentPage}
                totalPages={queuePagination.totalPages}
                onPageChange={queuePagination.setCurrentPage}
              />
            </div>
          </div>

          {/* Right Sticky Review & Edit Panel */}
          {activeItem ? (
            <div className="min-w-0 xl:col-span-7">
              <div className="space-y-4 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 sm:p-6 xl:sticky xl:top-[84px]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h2 className="truncate text-lg font-semibold text-ink-primary">
                      {activeItem.lead?.company_name ?? 'Mitra B2B'}
                    </h2>
                    <p className="font-mono text-xs text-ink-muted">
                      {activeItem.lead?.city ?? '-'}
                      {activeItem.lead?.pic_name ? ` | PIC: ${activeItem.lead.pic_name}` : ''}
                      {` | Revisi ${activeItem.revision_count}/${MAX_OUTREACH_REVISIONS}`}
                    </p>
                  </div>

                  {activeItem.proposal ? (
                    <Link
                      to={`/documents/${activeItem.proposal.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-primary shadow-surface-1 transition-colors hover:bg-rail hover:text-white"
                    >
                      <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span className="max-w-[200px] truncate">
                        {activeItem.proposal.file_name}
                      </span>
                    </Link>
                  ) : null}
                </div>

                {/* Contact Status Strip + Inline Edit Kontak */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {activePhoneType === 'MOBILE_WA' ? (
                      <Badge variant="pastelSage">
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        <span>
                          Siap WA:{' '}
                          {activeItem.lead?.whatsapp_number ?? activeItem.lead?.phone}
                        </span>
                      </Badge>
                    ) : activePhoneType === 'LANDLINE' ? (
                      <Badge variant="pastelButter">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>
                          Telepon Kabel ({activeItem.lead?.office_phone ?? activeItem.lead?.phone})
                        </span>
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Belum Ada Nomor WA</span>
                      </Badge>
                    )}

                    {activeItem.lead?.email ? (
                      <Badge variant="pastelSky">
                        <Mail className="h-3 w-3" aria-hidden="true" />
                        <span>{activeItem.lead.email}</span>
                      </Badge>
                    ) : (
                      <Badge variant="plain">Belum Ada Email Mitra</Badge>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openContactEditor(activeItem)}
                    className="min-h-[36px] rounded-full px-3 text-xs sm:min-h-[32px]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Kontak</span>
                  </Button>
                </div>

                {activeItem.channel === 'WHATSAPP' && activePhoneType !== 'MOBILE_WA' ? (
                  <p className="rounded-xl bg-pastel-butter/75 px-3.5 py-2.5 text-xs leading-relaxed text-[#5C430B]">
                    Nomor yang tercatat saat ini{' '}
                    {activePhoneType === 'LANDLINE'
                      ? 'berupa telepon kabel kantor (bukan nomor WhatsApp seluler).'
                      : 'masih kosong.'}{' '}
                    Klik <strong>Edit Kontak</strong> untuk menambahkan nomor WhatsApp mitra bila Anda mengetahuinya.
                  </p>
                ) : null}

                <div className="space-y-3 rounded-2xl bg-white p-4 shadow-surface-1">
                  {activeItem.channel === 'EMAIL' ? (
                    <div className="space-y-1">
                      <Label htmlFor="apr-subject" className="text-xs">
                        Subjek Email
                      </Label>
                      <Input
                        id="apr-subject"
                        value={subjectDraft}
                        onChange={(e) => setSubjectDraft(e.target.value)}
                      />
                    </div>
                  ) : null}

                  <div className="space-y-1">
                    <Label htmlFor="apr-body" className="text-xs">
                      Isi Pesan Penawaran
                    </Label>
                    <Textarea
                      id="apr-body"
                      rows={7}
                      value={messageDraft}
                      onChange={(e) => setMessageDraft(e.target.value)}
                      className="text-[14.5px] leading-relaxed"
                    />
                  </div>

                  {activeItem.rejection_note ? (
                    <p className="rounded-xl bg-pastel-butter/60 px-3 py-2 text-xs text-[#5C430B]">
                      Catatan revisi terakhir: {activeItem.rejection_note}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isApproving || isRejecting}
                      className="min-h-[40px] rounded-full sm:min-h-[36px]"
                      onClick={() => {
                        setRegenerateWithAi(activeItem.revision_count < MAX_OUTREACH_REVISIONS);
                        setRejectDialogOpen(true);
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject / Revisi</span>
                    </Button>
                    {isDirty ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isSaving}
                        className="min-h-[40px] rounded-full sm:min-h-[36px]"
                        onClick={() => void handleSaveManualEdit()}
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                      </Button>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={isApproving || isSaving}
                    className="min-h-[40px] rounded-full px-5 sm:min-h-[36px]"
                    onClick={() => void handleApproveSingle()}
                  >
                    {isApproving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isApproving ? 'Mengirim...' : 'Approve & Kirim'}</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Inline Edit Contact Dialog */}
      <Dialog open={contactDialogOpen} onOpenChange={setContactDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Kontak Mitra</DialogTitle>
            <DialogDescription>
              Tambahkan nomor WhatsApp seluler, email resmi, atau nama PIC untuk{' '}
              <strong>{activeItem?.lead?.company_name ?? 'mitra'}</strong>. Nomor telepon kantor hasil riset tetap disimpan sebagai arsip.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edit-wa">Nomor WhatsApp (Seluler 08xx / +628xx)</Label>
              <Input
                id="edit-wa"
                placeholder="Contoh: 0812-7900-4411"
                value={contactWaDraft}
                onChange={(e) => setContactWaDraft(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-email">Email Mitra</Label>
              <Input
                id="edit-email"
                type="email"
                placeholder="Contoh: pengadaan@mitra.co.id"
                value={contactEmailDraft}
                onChange={(e) => setContactEmailDraft(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="edit-pic">Nama PIC (Opsional)</Label>
                <Input
                  id="edit-pic"
                  placeholder="Contoh: Ibu Rina (Manajer Pengadaan)"
                  value={contactPicDraft}
                  onChange={(e) => setContactPicDraft(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="edit-office">Telepon Kantor (Arsip)</Label>
                <Input
                  id="edit-office"
                  placeholder="Contoh: 0721-555123"
                  value={contactOfficeDraft}
                  onChange={(e) => setContactOfficeDraft(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={isSavingContact}>
                Batal
              </Button>
            </DialogClose>
            <Button onClick={() => void handleSaveContact()} disabled={isSavingContact}>
              {isSavingContact ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isSavingContact ? 'Menyimpan...' : 'Simpan Kontak'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Post-Approve Quick Action Dialog */}
      <Dialog open={approvedDialogOpen} onOpenChange={setApprovedDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Penawaran Disetujui &amp; Siap Dikirim</DialogTitle>
            <DialogDescription>
              Semua draf telah dicatat di Sandbox Inbox. Gunakan tombol di bawah untuk langsung membuka WhatsApp atau tab Gmail Web dengan isi pesan dan tautan dokumen terisi.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
            {approvedActions.map((entry) => (
              <div
                key={entry.id}
                className="space-y-2 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-panel-muted/60 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-primary">{entry.companyName}</p>
                  <Badge
                    variant={entry.channel === 'WHATSAPP' ? 'pastelSage' : 'pastelSky'}
                    className="text-[11px]"
                  >
                    {entry.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {entry.result.whatsappPreviewUrl ? (
                    <Button asChild size="sm" className="min-h-[36px] rounded-full">
                      <a
                        href={entry.result.whatsappPreviewUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka WhatsApp (wa.me)</span>
                      </a>
                    </Button>
                  ) : (
                    <Badge variant="pastelButter" className="text-[11px]">
                      {entry.result.phoneType === 'LANDLINE'
                        ? 'Telepon Kabel (Belum ada nomor WA)'
                        : 'Nomor WA tidak tersedia'}
                    </Badge>
                  )}

                  {entry.result.gmailComposeUrl ? (
                    <Button asChild size="sm" variant="secondary" className="min-h-[36px] rounded-full">
                      <a
                        href={entry.result.gmailComposeUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Buka Gmail</span>
                      </a>
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button asChild variant="secondary">
              <Link to="/inbox">Lihat di Sandbox Inbox</Link>
            </Button>
            <DialogClose asChild>
              <Button>Selesai</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch Confirm Dialog */}
      <Dialog open={batchDialogOpen} onOpenChange={setBatchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kirim {selectedIds.length} Penawaran ke Sandbox?</DialogTitle>
            <DialogDescription>
              Semua pesan yang dicentang akan disetujui dan dicatat di Sandbox Inbox dengan tombol langsung WhatsApp (wa.me) dan Gmail Web.
              {emailTargetMode === 'TEST_EMAIL'
                ? workspace?.test_email
                  ? ` Salinan Resend dikirim ke ${workspace.test_email}.`
                  : ' (test_email belum diatur di Settings, jadi akan dicatat di Sandbox).'
                : emailTargetMode === 'LEAD_EMAIL'
                  ? ' Salinan Resend dikirim hanya ke email mitra yang telah Anda input manual.'
                  : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={isApproving}>
                Batal
              </Button>
            </DialogClose>
            <Button onClick={() => void handleApproveBatch()} disabled={isApproving}>
              {isApproving ? 'Memproses...' : 'Ya, Approve & Kirim'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject & Regenerate Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak atau Minta Revisi AI</DialogTitle>
            <DialogDescription>
              Tuliskan alasan penolakan atau poin koreksi. AI dapat menulis ulang draf maksimal {MAX_OUTREACH_REVISIONS} kali.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="rej-note">Catatan Perbaikan (Wajib)</Label>
              <Textarea
                id="rej-note"
                rows={3}
                placeholder="Contoh: Persingkat pembuka dan tekankan kebutuhan suplai rutin bulanan."
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
              <Checkbox
                checked={
                  regenerateWithAi &&
                  (activeItem?.revision_count ?? 0) < MAX_OUTREACH_REVISIONS
                }
                disabled={(activeItem?.revision_count ?? 0) >= MAX_OUTREACH_REVISIONS}
                onCheckedChange={(v) => setRegenerateWithAi(Boolean(v))}
              />
              <span>
                {(activeItem?.revision_count ?? 0) >= MAX_OUTREACH_REVISIONS
                  ? `Batas revisi AI (${MAX_OUTREACH_REVISIONS}/${MAX_OUTREACH_REVISIONS}) tercapai`
                  : `Revisi otomatis via AI (${activeItem?.revision_count ?? 0}/${MAX_OUTREACH_REVISIONS})`}
              </span>
            </label>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={isRejecting}>
                Batal
              </Button>
            </DialogClose>
            <Button onClick={() => void handleRejectSubmit()} disabled={isRejecting}>
              {isRejecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isRejecting
                  ? 'Memproses...'
                  : regenerateWithAi &&
                      (activeItem?.revision_count ?? 0) < MAX_OUTREACH_REVISIONS
                    ? 'Revisi Draf via AI'
                    : 'Tolak Draf'}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
