import {
  AgentRunReplayResponseSchema,
  AgentRunSummarySchema,
  CustomLeadAcceptedResponseSchema,
  DEFAULT_SCORE_THRESHOLD,
  DEMO_PRESETS,
  MAX_CANDIDATES_PER_RUN,
  MAX_SCORE_THRESHOLD,
  MIN_SCORE_THRESHOLD,
  RunAgentAcceptedResponseSchema,
  type DemoPreset,
  type OutreachChannel,
  type ValidDynamicRubric,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Mail,
  MessageSquare,
  Play,
  Plus,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FeatureIcon } from '@/components/brand';
import {
  DocumentModePicker,
  type DocumentModeValue,
} from '@/components/domain/DocumentModePicker';
import { RubricCard } from '@/components/domain/RubricCard';
import { TracePanel, type TraceStepItem } from '@/components/domain/TracePanel';
import { WorkspaceGateCard } from '@/components/domain/WorkspaceGateCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import {
  extractRubricFromSseEvent,
  sseEventToTraceStep,
  useAgentStream,
  type StreamErrorInfo,
  type StreamTerminalSummary,
} from '@/hooks/useAgentStream';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

function buildInitialDocConfig(preset: DemoPreset): DocumentModeValue {
  if (preset.docMode === 'FILLED_DOCX') {
    return {
      docMode: 'FILLED_DOCX',
      useDefaultTemplate: true,
      fileName: preset.defaultFileName ?? 'template_kerjasama_apotek.docx',
      detectedPlaceholders: [...(preset.defaultPlaceholders ?? [])],
    };
  }
  if (preset.docMode === 'UPLOADED_PDF') {
    return {
      docMode: 'UPLOADED_PDF',
      useDefaultTemplate: true,
      fileName: preset.defaultFileName ?? 'profil_apotek_contoh.pdf',
    };
  }
  return { docMode: 'AI_PDF', useDefaultTemplate: false };
}

export function CommandCenterPage() {
  const { workspaceId, modelSource, refreshPendingCount, refreshWorkspace } = useWorkspace();

  const [prompt, setPrompt] = useState(DEMO_PRESETS[0]!.goalPrompt);
  const [docConfig, setDocConfig] = useState<DocumentModeValue>(() =>
    buildInitialDocConfig(DEMO_PRESETS[0]!),
  );
  const [threshold, setThreshold] = useState<number>(DEFAULT_SCORE_THRESHOLD);
  const [channel, setChannel] = useState<OutreachChannel>('WHATSAPP');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<StreamErrorInfo | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [activeRunThreshold, setActiveRunThreshold] = useState<number>(DEFAULT_SCORE_THRESHOLD);

  const [initialRubric, setInitialRubric] = useState<ValidDynamicRubric | null>(null);
  const [initialSteps, setInitialSteps] = useState<TraceStepItem[]>([]);
  const [initialRunId, setInitialRunId] = useState<string | null>(null);

  const [customOpen, setCustomOpen] = useState(false);
  const [isCustomSubmitting, setIsCustomSubmitting] = useState(false);
  const [customCompany, setCustomCompany] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [customCity, setCustomCity] = useState('Bandar Lampung');
  const [customRating, setCustomRating] = useState('4.6');
  const [customPhone, setCustomPhone] = useState('');
  const [customWebsite, setCustomWebsite] = useState('');
  const [customNotes, setCustomNotes] = useState('');

  const handleStreamComplete = useCallback(
    (summary: StreamTerminalSummary) => {
      void refreshPendingCount();
      void refreshWorkspace();

      if (summary.emptyReason === 'ZERO_RESULTS') {
        toast.info('Tidak ada bisnis yang ditemukan untuk kueri tersebut.');
      } else if (summary.emptyReason === 'ALL_DISQUALIFIED') {
        toast.info('Semua kandidat di bawah ambang skor. Coba turunkan slider.');
      } else if (summary.status === 'PARTIAL_SUCCESS') {
        toast.warning(
          `Selesai parsial: ${summary.qualifiedCount} lolos, ${summary.failedCount} gagal diproses.`,
        );
      } else {
        toast.success(
          `Eksekusi selesai (${summary.qualifiedCount} mitra lolos -> Batch Approval Gate).`,
        );
      }
    },
    [refreshPendingCount, refreshWorkspace],
  );

  const handleStreamError = useCallback((err: StreamErrorInfo) => {
    if (err.code === 'NON_B2B_REQUEST') {
      toast.info('Permintaan di luar konteks B2B.');
    } else {
      toast.error(err.message);
    }
  }, []);

  const { steps, rubric, isStreaming, streamError, terminalSummary } = useAgentStream({
    runId: activeRunId,
    workspaceId,
    enabled: Boolean(activeRunId && workspaceId),
    onComplete: handleStreamComplete,
    onError: handleStreamError,
  });

  // Load latest run trace on initial visit so panel is informative without re-running LLM.
  useEffect(() => {
    if (!workspaceId || activeRunId) return;
    let cancelled = false;

    async function loadLatestRun() {
      try {
        const runs = await apiFetch('/api/agents/runs', {
          workspaceId,
          schema: AgentRunSummarySchema.array(),
        });
        const latest = runs[0];
        if (!latest || cancelled) return;

        const replay = await apiFetch(`/api/agents/runs/${latest.id}/replay`, {
          workspaceId,
          schema: AgentRunReplayResponseSchema,
        });
        if (cancelled) return;

        setInitialRunId(replay.run.id);
        setActiveRunThreshold(replay.run.score_threshold);
        let rubricFound = false;
        if (replay.run.dynamic_rubric_json?.is_valid_b2b_request) {
          setInitialRubric(replay.run.dynamic_rubric_json);
          rubricFound = true;
        }

        const mapped = replay.run.tool_trace_json.map((ev, idx) => sseEventToTraceStep(ev, idx));
        setInitialSteps(mapped);

        if (!rubricFound) {
          for (const ev of replay.run.tool_trace_json) {
            const extracted = extractRubricFromSseEvent(ev);
            if (extracted) {
              setInitialRubric(extracted);
              break;
            }
          }
        }
      } catch {
        // Ignore initial preview load failures; user can start a fresh run directly.
      }
    }

    void loadLatestRun();
    return () => {
      cancelled = true;
    };
  }, [activeRunId, workspaceId]);

  if (!workspaceId) {
    return (
      <WorkspaceGateCard
        title="Command Center"
        subtitle="Masuk 1 klik untuk menjalankan Multi-Agent AI B2B, melihat Dynamic Qualification Rubric, dan memantau Live Execution Trace."
        iconName="feature-command-center"
      />
    );
  }

  const applyPreset = (preset: DemoPreset) => {
    setPrompt(preset.goalPrompt);
    setChannel(preset.channel);
    setThreshold(preset.scoreThreshold);
    setDocConfig(buildInitialDocConfig(preset));
    setSubmitError(null);
  };

  const handleRunSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (prompt.trim().length < 5) {
      toast.error('Tulis target mitra B2B dan wilayah dengan jelas (minimal 5 karakter).');
      return;
    }

    const uploadedDocId = (docConfig as DocumentModeValue & { uploadedDocId?: string })
      .uploadedDocId;
    const needsTemplate = docConfig.docMode === 'UPLOADED_PDF' || docConfig.docMode === 'FILLED_DOCX';
    const useDefaultTemplate =
      docConfig.useDefaultTemplate || (needsTemplate && !uploadedDocId);

    if (needsTemplate && !docConfig.useDefaultTemplate && !uploadedDocId) {
      toast.info(
        'Berkas lokal belum terunggah ke server; menjalankan dengan template bawaan agar pipeline tetap berjalan.',
      );
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setInitialSteps([]);
    setInitialRubric(null);

    try {
      const accepted = await apiFetch('/api/agents/run', {
        method: 'POST',
        workspaceId,
        body: {
          goalPrompt: prompt.trim(),
          scoreThreshold: threshold,
          docMode: docConfig.docMode,
          uploadedDocId: uploadedDocId ?? null,
          useDefaultTemplate,
          channel,
        },
        schema: RunAgentAcceptedResponseSchema,
      });

      setActiveRunThreshold(threshold);
      setActiveRunId(accepted.runId);
    } catch (err) {
      if (isApiClientError(err)) {
        setSubmitError({
          code: err.code,
          message: err.message,
          action: err.action,
        });
        toast.error(err.message);
      } else {
        setSubmitError({
          code: 'INTERNAL_ERROR',
          message: 'Gagal memulai eksekusi agen.',
        });
        toast.error('Gagal memulai eksekusi agen.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customCompany.trim() || !customCategory.trim() || !customCity.trim()) {
      toast.error('Nama perusahaan, kategori, dan kota wajib diisi.');
      return;
    }

    const parsedRating = customRating.trim() ? Number(customRating) : null;
    const uploadedDocId = (docConfig as DocumentModeValue & { uploadedDocId?: string })
      .uploadedDocId;

    setIsCustomSubmitting(true);
    setSubmitError(null);

    try {
      const accepted = await apiFetch('/api/leads/custom', {
        method: 'POST',
        workspaceId,
        body: {
          company_name: customCompany.trim(),
          category: customCategory.trim(),
          city: customCity.trim(),
          rating: parsedRating !== null && Number.isFinite(parsedRating) ? parsedRating : 4.5,
          reviews_count: 15,
          phone: customPhone.trim() || null,
          website: customWebsite.trim() || null,
          notes: customNotes.trim() || null,
          goalPrompt: prompt.trim().length >= 5 ? prompt.trim() : `Audit mitra ${customCategory.trim()} di ${customCity.trim()}`,
          docMode: docConfig.docMode,
          scoreThreshold: threshold,
          channel,
          uploadedDocId: uploadedDocId ?? null,
          useDefaultTemplate: true,
        },
        schema: CustomLeadAcceptedResponseSchema,
      });

      setCustomCompany('');
      setCustomCategory('');
      setCustomPhone('');
      setCustomWebsite('');
      setCustomNotes('');
      setCustomOpen(false);
      setActiveRunThreshold(threshold);
      setActiveRunId(accepted.runId);
      toast.success('Audit bisnis kustom dimulai secara live.');
    } catch (err) {
      if (isApiClientError(err)) {
        setSubmitError({ code: err.code, message: err.message, action: err.action });
        toast.error(err.message);
      } else {
        toast.error('Gagal mengirim bisnis kustom.');
      }
    } finally {
      setIsCustomSubmitting(false);
    }
  };

  const displayRubric = activeRunId ? rubric : initialRubric;
  const displaySteps = activeRunId ? steps : initialSteps;
  const displayRunId = activeRunId ?? initialRunId;
  const activeError = submitError ?? streamError;
  const busy = isSubmitting || isStreaming;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Prompt, Presets, Document Mode & Controls */}
      <div className="min-w-0 space-y-5 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <FeatureIcon name="feature-command-center" framed size={22} />
            <div className="min-w-0">
              <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
                Command Center
              </h1>
              <p className="text-xs text-ink-muted">
                Mode AI aktif:{' '}
                <span className="font-mono font-medium text-ink-secondary">{modelSource}</span>
              </p>
            </div>
          </div>

          <Dialog open={customOpen} onOpenChange={setCustomOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm" className="rounded-full" disabled={busy}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bisnis Kustom</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Audit Bisnis Kustom (Non-Hardcode)</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => void handleCustomSubmit(e)} className="space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="custom-company">Nama Perusahaan</Label>
                    <Input
                      id="custom-company"
                      placeholder="PT Mitra Farmasi Sejahtera"
                      value={customCompany}
                      onChange={(e) => setCustomCompany(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-category">Kategori</Label>
                    <Input
                      id="custom-category"
                      placeholder="Pabrik Farmasi & PBF"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="custom-city">Kota</Label>
                    <Input
                      id="custom-city"
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-rating">Rating (0–5)</Label>
                    <Input
                      id="custom-rating"
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      value={customRating}
                      onChange={(e) => setCustomRating(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="custom-phone">Telepon / WhatsApp</Label>
                    <Input
                      id="custom-phone"
                      placeholder="0721-555123"
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-website">Website (opsional)</Label>
                    <Input
                      id="custom-website"
                      placeholder="https://mitra.co.id"
                      value={customWebsite}
                      onChange={(e) => setCustomWebsite(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="custom-notes">Catatan / Ulasan Konteks</Label>
                  <Textarea
                    id="custom-notes"
                    rows={2}
                    placeholder="Aktif beroperasi, melayani suplai grosir rutin untuk apotek"
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Batal
                    </Button>
                  </DialogClose>
                  <Button type="submit" disabled={isCustomSubmitting}>
                    {isCustomSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Mengirim...</span>
                      </>
                    ) : (
                      <span>Evaluasi Sekarang</span>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* 1-Click Demo Presets */}
        <div className="flex flex-wrap gap-2">
          {DEMO_PRESETS.map((preset) => {
            const active = prompt === preset.goalPrompt;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                disabled={busy}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                  active
                    ? 'border-rail bg-rail text-white'
                    : 'border-[rgba(55,53,47,0.1)] bg-panel-muted text-ink-primary hover:bg-pastel-sage'
                }`}
              >
                <span>{preset.title}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] ${
                    active ? 'bg-white/15 text-white' : 'bg-white text-ink-muted'
                  }`}
                >
                  {preset.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Error / Guardrail Alert Banner */}
        {activeError ? (
          <div
            role="alert"
            className={`rounded-2xl border p-4 text-sm ${
              activeError.code === 'NON_B2B_REQUEST'
                ? 'border-status-cautionBorder bg-status-cautionBg/70 text-status-cautionText'
                : 'border-status-dangerBorder bg-status-dangerBg/60 text-status-dangerText'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {activeError.code === 'NON_B2B_REQUEST' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-2.5">
                <p className="font-medium leading-relaxed">{activeError.message}</p>
                <div className="flex flex-wrap gap-2">
                  {activeError.code === 'RATE_LIMIT_EXCEEDED' ? (
                    <>
                      <Button asChild size="sm" variant="secondary" className="rounded-full">
                        <Link to="/runs">
                          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Buka Replay Trace</span>
                        </Link>
                      </Button>
                      <Button asChild size="sm" className="rounded-full">
                        <Link to="/settings">
                          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aktifkan BYOK</span>
                        </Link>
                      </Button>
                    </>
                  ) : null}
                  {activeError.code === 'BYOK_INVALID_KEY' ? (
                    <Button asChild size="sm" variant="secondary" className="rounded-full">
                      <Link to="/settings">Kembali ke System AI</Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Main Run Composer */}
        <form
          onSubmit={(e) => void handleRunSubmit(e)}
          className="space-y-5 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1"
        >
          <div className="space-y-1.5">
            <Label htmlFor="cc-prompt">Target Mitra B2B</Label>
            <Textarea
              id="cc-prompt"
              rows={3}
              placeholder="Contoh: Cari 5 pabrik obat aktif di Lampung dengan rating >= 4.0 dan punya kontak kantor..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={busy}
              className="resize-none rounded-2xl text-[14.5px] leading-relaxed"
            />
          </div>

          <div className="space-y-2">
            <Label>Dokumen Kerja Sama (3 Mode)</Label>
            <DocumentModePicker value={docConfig} onChange={setDocConfig} />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-2xl bg-panel-muted p-4 sm:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <Label htmlFor="cc-threshold" className="text-xs font-medium text-ink-secondary">
                  Ambang Skor Lolos
                </Label>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-mono font-semibold tabular-nums text-primary-hover shadow-surface-1">
                  &gt;= {threshold}/100
                </span>
              </div>
              <Slider
                id="cc-threshold"
                min={MIN_SCORE_THRESHOLD}
                max={MAX_SCORE_THRESHOLD}
                step={5}
                value={[threshold]}
                onValueChange={(vals) => setThreshold(vals[0] ?? DEFAULT_SCORE_THRESHOLD)}
                disabled={busy}
                aria-label="Ambang skor kelulusan mitra"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-ink-secondary">Kanal Penawaran</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-full bg-white p-1 shadow-surface-1">
                <button
                  type="button"
                  onClick={() => setChannel('WHATSAPP')}
                  disabled={busy}
                  aria-pressed={channel === 'WHATSAPP'}
                  className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
                    channel === 'WHATSAPP'
                      ? 'bg-rail text-white'
                      : 'text-ink-secondary hover:bg-panel-muted'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('EMAIL')}
                  disabled={busy}
                  aria-pressed={channel === 'EMAIL'}
                  className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
                    channel === 'EMAIL'
                      ? 'bg-rail text-white'
                      : 'text-ink-secondary hover:bg-panel-muted'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-ink-muted">
              Maks. {MAX_CANDIDATES_PER_RUN} kandidat/run · Hard Lock FR-03 aktif
            </span>
            <Button type="submit" size="lg" className="rounded-full px-6" disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Menjalankan Agen...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Jalankan Agen</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* Right: Live Execution Trace & Dynamic Rubric */}
      <aside className="min-w-0 xl:col-span-5">
        <div className="space-y-4 rounded-[24px] border border-[rgba(55,53,47,0.06)] bg-panel-muted p-5 xl:sticky xl:top-[84px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isStreaming
                    ? 'animate-pulse bg-primary ring-4 ring-primary/20'
                    : 'bg-primary'
                }`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-ink-primary">
                {isStreaming ? 'Live Trace Berjalan (SSE)' : 'Execution Trace'}
              </h2>
            </div>

            {displayRunId && !isStreaming ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/runs/${displayRunId}`}
                  className="text-xs font-medium text-ink-secondary hover:text-ink-primary"
                >
                  Detail
                </Link>
                <Link
                  to="/leads"
                  className="text-xs font-medium text-ink-secondary hover:text-ink-primary"
                >
                  CRM
                </Link>
                <Link
                  to="/approvals"
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rail shadow-surface-1 transition-colors hover:bg-rail hover:text-white"
                >
                  <span>Approval Gate</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </div>

          {terminalSummary ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className={`rounded-2xl border p-3.5 text-xs ${
                terminalSummary.emptyReason || terminalSummary.status === 'PARTIAL_SUCCESS'
                  ? 'border-status-cautionBorder bg-status-cautionBg/70 text-status-cautionText'
                  : 'border-brand-highlight bg-pastel-sage/60 text-primary-hover'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                <span>
                  {terminalSummary.message ??
                    `Selesai: ${terminalSummary.qualifiedCount} lolos, ${terminalSummary.disqualifiedCount} gugur${
                      terminalSummary.failedCount > 0 ? `, ${terminalSummary.failedCount} gagal` : ''
                    }.`}
                </span>
                {typeof terminalSummary.estimatedCostIdr === 'number' ? (
                  <span className="font-mono tabular-nums">
                    Rp {terminalSummary.estimatedCostIdr.toFixed(2).replace('.', ',')}
                  </span>
                ) : null}
              </div>
            </motion.div>
          ) : null}

          {displayRubric ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="rounded-2xl border border-[rgba(55,53,47,0.07)] bg-white p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-primary">
                  Dynamic Qualification Rubric
                </span>
                <Badge variant="pastelSage" className="font-mono text-[11px]">
                  100 pts
                </Badge>
              </div>
              <RubricCard rubric={displayRubric} threshold={activeRunThreshold} />
            </motion.div>
          ) : null}

          <TracePanel steps={displaySteps} isLive={isStreaming} />
        </div>
      </aside>
    </div>
  );
}
