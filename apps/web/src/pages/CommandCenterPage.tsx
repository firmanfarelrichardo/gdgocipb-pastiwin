import {
  ArrowRight,
  Loader2,
  Mail,
  MessageSquare,
  Play,
  Plus,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FeatureIcon } from '@/components/brand';
import {
  DocumentModePicker,
  type DocumentModeValue,
} from '@/components/domain/DocumentModePicker';
import { RubricCard } from '@/components/domain/RubricCard';
import { TracePanel } from '@/components/domain/TracePanel';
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
  DEMO_PRESETS,
  useDemoData,
  type DemoPreset,
  type DemoRun,
  type OutreachChannel,
  type TraceStep,
} from '@/mocks/demoStore';

export function CommandCenterPage() {
  const { runs, startSimulatedRun, addCustomBusiness } = useDemoData();

  const [prompt, setPrompt] = useState(DEMO_PRESETS[0]!.prompt);
  const [docConfig, setDocConfig] = useState<DocumentModeValue>({
    docMode: 'FILLED_DOCX',
    useDefaultTemplate: true,
    fileName: 'template_kerjasama_apotek.docx',
    detectedPlaceholders: [
      '{{nama_mitra}}',
      '{{alamat_mitra}}',
      '{{alasan_kecocokan}}',
      '{{tanggal}}',
      '{{nama_pengirim}}',
    ],
  });
  const [threshold, setThreshold] = useState<number>(65);
  const [channel, setChannel] = useState<OutreachChannel>('WHATSAPP');

  const [activeRun, setActiveRun] = useState<DemoRun | null>(runs[0] ?? null);
  const [visibleSteps, setVisibleSteps] = useState<TraceStep[]>(runs[0]?.trace ?? []);
  const [isStreaming, setIsStreaming] = useState(false);

  const [customOpen, setCustomOpen] = useState(false);
  const [customCompany, setCustomCompany] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [customCity, setCustomCity] = useState('Bandar Lampung');
  const [customPhone, setCustomPhone] = useState('');
  const [customNotes, setCustomNotes] = useState('');

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const applyPreset = (preset: DemoPreset) => {
    setPrompt(preset.prompt);
    setChannel(preset.channel);
    setThreshold(preset.threshold);
    if (preset.docMode === 'FILLED_DOCX') {
      setDocConfig({
        docMode: 'FILLED_DOCX',
        useDefaultTemplate: true,
        fileName: 'template_kerjasama_apotek.docx',
        detectedPlaceholders: [
          '{{nama_mitra}}',
          '{{alamat_mitra}}',
          '{{alasan_kecocokan}}',
          '{{tanggal}}',
          '{{nama_pengirim}}',
        ],
      });
    } else if (preset.docMode === 'UPLOADED_PDF') {
      setDocConfig({
        docMode: 'UPLOADED_PDF',
        useDefaultTemplate: true,
        fileName: 'profil_apotek_contoh.pdf',
      });
    } else {
      setDocConfig({ docMode: 'AI_PDF', useDefaultTemplate: false });
    }
  };

  const streamRunSteps = (run: DemoRun) => {
    clearTimers();
    setActiveRun(run);
    setVisibleSteps([]);
    setIsStreaming(true);

    run.trace.forEach((step, idx) => {
      const id = window.setTimeout(() => {
        setVisibleSteps((prev) => [...prev, step]);
        if (idx === run.trace.length - 1) {
          setIsStreaming(false);
          toast.success('Eksekusi selesai. Draf masuk Batch Approval Gate.');
        }
      }, (idx + 1) * 480);
      timersRef.current.push(id);
    });
  };

  const handleRunSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (prompt.trim().length < 8) {
      toast.error('Tulis target mitra dan wilayah dengan jelas.');
      return;
    }

    const created = startSimulatedRun({
      goalPrompt: prompt,
      docMode: docConfig.docMode,
      scoreThreshold: threshold,
      channel,
      fileName: docConfig.fileName,
      placeholders: docConfig.detectedPlaceholders,
    });
    streamRunSteps(created);
  };

  const handleCustomSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customCompany.trim() || !customCategory.trim() || !customCity.trim()) return;

    const { lead, run } = addCustomBusiness({
      companyName: customCompany,
      category: customCategory,
      city: customCity,
      phone: customPhone,
      notes: customNotes,
      docMode: docConfig.docMode,
      channel,
      scoreThreshold: threshold,
    });

    setCustomCompany('');
    setCustomCategory('');
    setCustomPhone('');
    setCustomNotes('');
    setCustomOpen(false);
    streamRunSteps(run);
    toast.success(`${lead.company_name} selesai dievaluasi (${lead.qualification_score}/100).`);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Prompt, Presets, Document Mode & Controls */}
      <div className="min-w-0 space-y-5 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FeatureIcon name="feature-command-center" framed size={22} />
            <h1 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[30px]">
              Command Center
            </h1>
          </div>

          <Dialog open={customOpen} onOpenChange={setCustomOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm" className="rounded-full">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bisnis Kustom</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Audit Bisnis Kustom</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCustomSubmit} className="space-y-3.5">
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
                      placeholder="Distributor PBF"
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
                    <Label htmlFor="custom-phone">Telepon / WhatsApp</Label>
                    <Input
                      id="custom-phone"
                      placeholder="+62 812-xxxx-xxxx"
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="custom-notes">Catatan Singkat</Label>
                  <Textarea
                    id="custom-notes"
                    rows={2}
                    placeholder="Aktif beroperasi, butuh suplai rutin"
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
                  <Button type="submit">Evaluasi Sekarang</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* 1-Click Demo Presets */}
        <div className="flex flex-wrap gap-2">
          {DEMO_PRESETS.map((preset) => {
            const active = prompt === preset.prompt;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-rail bg-rail text-white'
                    : 'border-[rgba(55,53,47,0.1)] bg-panel-muted text-ink-primary hover:bg-pastel-sage'
                }`}
              >
                <span>{preset.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] ${
                    active ? 'bg-white/15 text-white' : 'bg-white text-ink-muted'
                  }`}
                >
                  {preset.tag}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Run Composer */}
        <form
          onSubmit={handleRunSubmit}
          className="space-y-5 rounded-[22px] border border-[rgba(55,53,47,0.08)] bg-white p-5 shadow-surface-1"
        >
          <div className="space-y-1.5">
            <Label htmlFor="cc-prompt">Target Mitra B2B</Label>
            <Textarea
              id="cc-prompt"
              rows={3}
              placeholder="Contoh: Cari 5 pabrik obat aktif di Lampung dengan rating >= 4.0..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isStreaming}
              className="resize-none rounded-2xl text-[14.5px] leading-relaxed"
            />
          </div>

          <div className="space-y-2">
            <Label>Dokumen Kerja Sama</Label>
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
                min={50}
                max={90}
                step={5}
                value={[threshold]}
                onValueChange={(vals) => setThreshold(vals[0] ?? 65)}
                disabled={isStreaming}
                aria-label="Ambang skor kelulusan mitra"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-ink-secondary">Kanal Penawaran</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-full bg-white p-1 shadow-surface-1">
                <button
                  type="button"
                  onClick={() => setChannel('WHATSAPP')}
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
              Maks. 5 kandidat/run · Hard Lock FR-03 aktif
            </span>
            <Button type="submit" size="lg" className="rounded-full px-6" disabled={isStreaming}>
              {isStreaming ? (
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
                {isStreaming ? 'Live Trace Berjalan' : 'Execution Trace'}
              </h2>
            </div>

            {activeRun && !isStreaming ? (
              <div className="flex items-center gap-2">
                <Link
                  to={`/runs/${activeRun.id}`}
                  className="text-xs font-medium text-ink-secondary hover:text-ink-primary"
                >
                  Detail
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

          {activeRun ? (
            <div className="rounded-2xl border border-[rgba(55,53,47,0.07)] bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-primary">Rubrik Dinamis</span>
                <Badge variant="pastelSage" className="font-mono text-[11px]">
                  100 pts
                </Badge>
              </div>
              <RubricCard rubric={activeRun.rubric} threshold={activeRun.score_threshold} />
            </div>
          ) : null}

          <TracePanel steps={visibleSteps} isLive={isStreaming} />
        </div>
      </aside>
    </div>
  );
}
