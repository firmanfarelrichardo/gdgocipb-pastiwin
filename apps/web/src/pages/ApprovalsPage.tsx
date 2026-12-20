import {
  Check,
  FileText,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BRAND_VISUAL_ASSETS, FeatureIcon } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDemoData } from '@/mocks/demoStore';

export function ApprovalsPage() {
  const {
    outreach,
    proposals,
    updateOutreachDraft,
    approveOutreachItems,
    rejectOutreachItem,
  } = useDemoData();

  const pendingItems = useMemo(
    () => outreach.filter((item) => item.approval_status === 'PENDING_APPROVAL'),
    [outreach],
  );

  const [activeId, setActiveId] = useState<string | null>(pendingItems[0]?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sendToTestEmail, setSendToTestEmail] = useState(false);

  const activeItem =
    pendingItems.find((item) => item.id === activeId) ?? pendingItems[0] ?? null;

  const [subjectDraft, setSubjectDraft] = useState(activeItem?.subject ?? '');
  const [messageDraft, setMessageDraft] = useState(activeItem?.draft_message ?? '');

  const [batchDialogOpen, setBatchDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionNote, setRejectionNote] = useState('');
  const [regenerateWithAi, setRegenerateWithAi] = useState(true);

  useEffect(() => {
    setSubjectDraft(activeItem?.subject ?? '');
    setMessageDraft(activeItem?.draft_message ?? '');
  }, [activeItem?.id, activeItem?.subject, activeItem?.draft_message]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => pendingItems.some((item) => item.id === id)));
  }, [pendingItems]);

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

  const handleSaveManualEdit = () => {
    if (!activeItem) return;
    updateOutreachDraft(activeItem.id, {
      subject: activeItem.channel === 'EMAIL' ? subjectDraft.trim() : null,
      draft_message: messageDraft.trim(),
    });
    toast.success('Perubahan draf disimpan.');
  };

  const handleApproveSingle = () => {
    if (!activeItem) return;
    if (isDirty) handleSaveManualEdit();
    const count = approveOutreachItems([activeItem.id], sendToTestEmail);
    if (count > 0) {
      toast.success(`Penawaran untuk ${activeItem.company_name} terkirim ke Sandbox Inbox.`);
    }
  };

  const handleApproveBatch = () => {
    if (selectedIds.length === 0) return;
    const count = approveOutreachItems(selectedIds, sendToTestEmail);
    setBatchDialogOpen(false);
    setSelectedIds([]);
    toast.success(`${count} penawaran disetujui dan dikirim ke Sandbox Inbox.`);
  };

  const handleRejectSubmit = () => {
    if (!activeItem || rejectionNote.trim().length < 5) {
      toast.error('Tulis catatan perbaikan minimal 5 karakter.');
      return;
    }
    const canRegen = regenerateWithAi && activeItem.revision_count < 2;
    const res = rejectOutreachItem(activeItem.id, rejectionNote.trim(), canRegen);
    if (!res.ok) {
      toast.error(res.error ?? 'Gagal memproses penolakan.');
      return;
    }
    setRejectionNote('');
    setRejectDialogOpen(false);
    toast.success(
      canRegen
        ? `Draf direvisi AI (${activeItem.revision_count + 1}/2).`
        : 'Draf ditolak dan dipindahkan ke Sandbox Inbox.',
    );
  };

  const linkedDoc = activeItem
    ? proposals.find((p) => p.id === activeItem.proposal_id)
    : undefined;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FeatureIcon name="feature-approval-gate" framed size={22} />
          <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
            Batch Approval Gate
          </h1>
          <Badge variant={pendingItems.length > 0 ? 'pastelButter' : 'pastelSage'} className="font-mono">
            {pendingItems.length}
          </Badge>
        </div>

        <Button asChild variant="secondary" size="sm" className="rounded-full">
          <Link to="/inbox">Sandbox Inbox</Link>
        </Button>
      </div>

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
                {selectedIds.length} dipilih
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-rail-muted">
                <Checkbox
                  checked={sendToTestEmail}
                  onCheckedChange={(v) => setSendToTestEmail(Boolean(v))}
                  className="border-white/40 data-[state=checked]:border-white data-[state=checked]:bg-white data-[state=checked]:text-rail"
                />
                <span>Salinan ke test_email</span>
              </label>
            </div>
            <Button
              type="button"
              size="sm"
              className="rounded-full bg-white text-rail shadow-none hover:bg-pastel-sage hover:text-rail"
              onClick={() => setBatchDialogOpen(true)}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Approve &amp; Kirim ({selectedIds.length})</span>
            </Button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {pendingItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-[rgba(55,53,47,0.08)] bg-white px-6 py-12 text-center shadow-surface-1">
          <img
            src={BRAND_VISUAL_ASSETS.emptyStateWorkspace.src}
            width={BRAND_VISUAL_ASSETS.emptyStateWorkspace.width}
            height={BRAND_VISUAL_ASSETS.emptyStateWorkspace.height}
            alt={BRAND_VISUAL_ASSETS.emptyStateWorkspace.alt}
            decoding="async"
            className="h-auto w-44 rounded-xl bg-white"
          />
          <p className="mt-4 text-base font-semibold text-ink-primary">Antrean Persetujuan Kosong</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button asChild size="sm" className="rounded-full px-4">
              <Link to="/command-center">Jalankan Agen</Link>
            </Button>
            <Button asChild variant="secondary" size="sm" className="rounded-full px-4">
              <Link to="/inbox">Buka Sandbox Inbox</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Queue */}
          <div className="min-w-0 space-y-3 xl:col-span-5">
            <div className="flex items-center justify-between rounded-2xl bg-panel-muted px-4 py-2.5">
              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-ink-primary">
                <Checkbox checked={allSelected} onCheckedChange={toggleSelectAll} />
                <span>Pilih Semua ({pendingItems.length})</span>
              </label>
              <span className="font-mono text-[11px] text-ink-muted">PENDING_APPROVAL</span>
            </div>

            <div className="space-y-2.5">
              {pendingItems.map((item) => {
                const isActive = activeItem?.id === item.id;
                const checked = selectedIds.includes(item.id);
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
                      aria-label={`Pilih ${item.company_name}`}
                      className="mt-1"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveId(item.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {item.company_name}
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
                      <div className="mt-2 flex items-center gap-2 font-mono text-[11px] text-ink-muted">
                        <span>{item.city}</span>
                        <span>·</span>
                        <span>Revisi {item.revision_count}/2</span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Sticky Review & Edit Panel */}
          {activeItem ? (
            <div className="min-w-0 xl:col-span-7">
              <div className="space-y-4 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 sm:p-6 xl:sticky xl:top-[84px]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold text-ink-primary">
                      {activeItem.company_name}
                    </h2>
                    <p className="font-mono text-xs text-ink-muted">
                      {activeItem.city} · {activeItem.phone ?? 'Tanpa nomor'} · Revisi{' '}
                      {activeItem.revision_count}/2
                    </p>
                  </div>

                  {linkedDoc ? (
                    <Link
                      to={`/documents/${linkedDoc.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-primary shadow-surface-1 transition-colors hover:bg-rail hover:text-white"
                    >
                      <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span className="max-w-[180px] truncate">{linkedDoc.file_name}</span>
                    </Link>
                  ) : null}
                </div>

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
                      Isi Pesan
                    </Label>
                    <Textarea
                      id="apr-body"
                      rows={6}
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
                      className="rounded-full"
                      onClick={() => {
                        setRegenerateWithAi(activeItem.revision_count < 2);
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
                        className="rounded-full"
                        onClick={handleSaveManualEdit}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Simpan Edit</span>
                      </Button>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full px-5"
                    onClick={handleApproveSingle}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve &amp; Kirim</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Batch Confirm Dialog */}
      <Dialog open={batchDialogOpen} onOpenChange={setBatchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kirim {selectedIds.length} Penawaran ke Sandbox?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-ink-secondary">
            Pengiriman dicatat di Sandbox Inbox{sendToTestEmail ? ' beserta salinan test_email' : ''}.
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button onClick={handleApproveBatch}>Ya, Approve &amp; Kirim</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject & Regenerate Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak atau Minta Revisi AI</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="rej-note">Catatan Perbaikan</Label>
              <Textarea
                id="rej-note"
                rows={3}
                placeholder="Contoh: Persingkat pembuka dan tambahkan opsi tempo 30 hari."
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-ink-secondary">
              <Checkbox
                checked={regenerateWithAi && (activeItem?.revision_count ?? 0) < 2}
                disabled={(activeItem?.revision_count ?? 0) >= 2}
                onCheckedChange={(v) => setRegenerateWithAi(Boolean(v))}
              />
              <span>
                {(activeItem?.revision_count ?? 0) >= 2
                  ? 'Batas revisi AI (2/2) tercapai'
                  : `Revisi otomatis via AI (${activeItem?.revision_count ?? 0}/2)`}
              </span>
            </label>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button onClick={handleRejectSubmit}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {regenerateWithAi && (activeItem?.revision_count ?? 0) < 2
                  ? 'Revisi Draf'
                  : 'Tolak Draf'}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
