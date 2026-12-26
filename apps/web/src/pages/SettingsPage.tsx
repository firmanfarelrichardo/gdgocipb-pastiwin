import {
  BYOK_PROVIDERS,
  BYOK_PROVIDER_CATALOG,
  ChatPersonaExampleItemSchema,
  TestLlmResponseSchema,
  WorkspaceSettingsResponseSchema,
  type BusinessRole,
  type ByokProvider,
  type ChatDefaultGoal,
  type ChatPersonaExampleItem,
  type ChatPersonaTone,
  type ChatResponseLength,
  type CommunicationTone,
  type SearchFeedbackMemory,
  type TestLlmResponse,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { FeatureIcon } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PaginationBar, usePagination } from '@/components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const PersonaExamplesResponseSchema = z.array(ChatPersonaExampleItemSchema);

const SYSTEM_PROVIDERS = ['gemini', 'deepseek'] as const;
type SystemProvider = (typeof SYSTEM_PROVIDERS)[number];

function ensureModelInList(models: readonly string[], current: string): string[] {
  const trimmed = current.trim();
  if (!trimmed || models.includes(trimmed)) {
    return [...models];
  }
  return [trimmed, ...models];
}

async function compressLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar logo.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Berkas gambar logo kosong.'));
        return;
      }

      const img = new window.Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar PNG/JPG yang valid.'));
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        const dataUrl =
          outputMime === 'image/jpeg'
            ? canvas.toDataURL('image/jpeg', 0.88)
            : canvas.toDataURL('image/png');
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

const ROLE_OPTIONS: Array<{ id: BusinessRole; label: string }> = [
  { id: 'BUYER', label: 'Cari Pemasok / Vendor (Buyer)' },
  { id: 'SELLER', label: 'Tawarkan Jasa / Produk (Seller)' },
  { id: 'BOTH', label: 'Kemitraan Dua Arah (Both)' },
];

const COMM_TONE_OPTIONS: Array<{ id: CommunicationTone; label: string }> = [
  { id: 'PROFESIONAL_HANGAT', label: 'Profesional Hangat' },
  { id: 'FORMAL', label: 'Formal Korporat' },
  { id: 'RINGKAS_LANGSUNG', label: 'Ringkas Langsung' },
];

const CHAT_TONE_OPTIONS: Array<{ id: ChatPersonaTone; label: string }> = [
  { id: 'RAMAH_PROFESIONAL', label: 'Ramah Profesional' },
  { id: 'FORMAL', label: 'Formal' },
  { id: 'SANTAI_RINGKAS', label: 'Santai Ringkas' },
];

const CHAT_LENGTH_OPTIONS: Array<{ id: ChatResponseLength; label: string }> = [
  { id: 'SINGKAT', label: 'Singkat (<= 50 kata)' },
  { id: 'SEDANG', label: 'Sedang (<= 100 kata)' },
  { id: 'DETAIL', label: 'Detail (<= 160 kata)' },
];

const CHAT_GOAL_OPTIONS: Array<{ id: ChatDefaultGoal; label: string }> = [
  { id: 'JADWALKAN_MEETING', label: 'Jadwalkan Meeting / Telepon' },
  { id: 'JAWAB_PERTANYAAN', label: 'Jawab Pertanyaan Faktual' },
  { id: 'TUTUP_DEAL', label: 'Arahkan ke Penawaran / Deal' },
  { id: 'FOLLOW_UP', label: 'Follow-Up Halus' },
];

export function SettingsPage() {
  const { workspaceId, workspace, isLoading, refreshWorkspace } = useWorkspace();

  // Tab 1: Profil & Konteks Bisnis AI
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [businessRole, setBusinessRole] = useState<BusinessRole>('BUYER');
  const [businessSummary, setBusinessSummary] = useState('');
  const [valueProposition, setValueProposition] = useState('');
  const [operatingRegion, setOperatingRegion] = useState('');
  const [idealPartnerCriteria, setIdealPartnerCriteria] = useState('');
  const [budgetOrOrderRange, setBudgetOrOrderRange] = useState('');
  const [communicationTone, setCommunicationTone] =
    useState<CommunicationTone>('PROFESIONAL_HANGAT');
  const [knowledgeFacts, setKnowledgeFacts] = useState<string[]>([]);
  const [factDraft, setFactDraft] = useState('');
  const [companyLogoDataUrl, setCompanyLogoDataUrl] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 4: Memori Feedback Pengguna (1-10 bintang + catatan pencarian)
  const [feedbackMemories, setFeedbackMemories] = useState<SearchFeedbackMemory[]>([]);
  const [fbCompany, setFbCompany] = useState('');
  const [fbRating, setFbRating] = useState<number>(8);
  const [fbNote, setFbNote] = useState('');
  const [isSavingFeedback, setIsSavingFeedback] = useState(false);

  // Tab 2: Persona & Memori Chat AI
  const [chatTone, setChatTone] = useState<ChatPersonaTone>('RAMAH_PROFESIONAL');
  const [chatLength, setChatLength] = useState<ChatResponseLength>('SEDANG');
  const [chatGoal, setChatGoal] = useState<ChatDefaultGoal>('JADWALKAN_MEETING');
  const [chatInstructions, setChatInstructions] = useState('');
  const [forbiddenRules, setForbiddenRules] = useState<string[]>([]);
  const [ruleDraft, setRuleDraft] = useState('');
  const [personaExamples, setPersonaExamples] = useState<ChatPersonaExampleItem[]>([]);
  const [isLoadingExamples, setIsLoadingExamples] = useState(false);
  const [chatMemoryAvailable, setChatMemoryAvailable] = useState(true);

  // Tab 3: Sumber AI & BYOK
  const [aiSourceMode, setAiSourceMode] = useState<'SYSTEM' | 'BYOK'>('SYSTEM');
  const [systemProvider, setSystemProvider] = useState<SystemProvider>('gemini');
  const [systemReasoningModel, setSystemReasoningModel] = useState<string>(
    BYOK_PROVIDER_CATALOG.gemini.defaultReasoningModel,
  );
  const [systemFastModel, setSystemFastModel] = useState<string>(
    BYOK_PROVIDER_CATALOG.gemini.defaultFastModel,
  );

  const [byokProvider, setByokProvider] = useState<ByokProvider>('openai');
  const [byokApiKey, setByokApiKey] = useState('');
  const [byokReasoningModel, setByokReasoningModel] = useState<string>(
    BYOK_PROVIDER_CATALOG.openai.defaultReasoningModel,
  );
  const [byokFastModel, setByokFastModel] = useState<string>(
    BYOK_PROVIDER_CATALOG.openai.defaultFastModel,
  );

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPersona, setIsSavingPersona] = useState(false);
  const [isSavingByok, setIsSavingByok] = useState(false);
  const [isTestingLlm, setIsTestingLlm] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [personaError, setPersonaError] = useState<string | null>(null);
  const [byokError, setByokError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TestLlmResponse | null>(null);

  useEffect(() => {
    if (!workspace) return;
    setBusinessName(workspace.business_name);
    setBusinessType(workspace.business_type);
    setOwnerName(workspace.owner_name);
    setContactInfo(workspace.contact_info);
    setTestEmail(workspace.test_email ?? '');

    const ctx = workspace.business_context_json;
    if (ctx) {
      setBusinessRole(ctx.business_role);
      setBusinessSummary(ctx.business_summary);
      setValueProposition(ctx.value_proposition);
      setOperatingRegion(ctx.operating_region);
      setIdealPartnerCriteria(ctx.ideal_partner_criteria);
      setBudgetOrOrderRange(ctx.budget_or_order_range);
      setCommunicationTone(ctx.communication_tone);
      setKnowledgeFacts(ctx.knowledge_facts ?? []);
      setCompanyLogoDataUrl(ctx.company_logo_data_url ?? null);
      setFeedbackMemories(ctx.search_feedback_memories ?? []);
    }

    const persona = workspace.chat_persona_config_json;
    if (persona) {
      setChatTone(persona.tone);
      setChatLength(persona.response_length);
      setChatGoal(persona.default_goal);
      setChatInstructions(persona.custom_instructions);
      setForbiddenRules(persona.forbidden_rules ?? []);
    }

    setAiSourceMode(workspace.byok_enabled ? 'BYOK' : 'SYSTEM');

    const sysProv: SystemProvider =
      workspace.byok_provider === 'deepseek' ? 'deepseek' : 'gemini';
    const sysCatalog = BYOK_PROVIDER_CATALOG[sysProv];
    setSystemProvider(sysProv);
    if (!workspace.byok_enabled && workspace.byok_provider === sysProv) {
      setSystemReasoningModel(workspace.byok_reasoning_model ?? sysCatalog.defaultReasoningModel);
      setSystemFastModel(workspace.byok_fast_model ?? sysCatalog.defaultFastModel);
    } else {
      setSystemReasoningModel(sysCatalog.defaultReasoningModel);
      setSystemFastModel(sysCatalog.defaultFastModel);
    }

    const provider: ByokProvider = workspace.byok_provider ?? 'openai';
    const catalog = BYOK_PROVIDER_CATALOG[provider];
    setByokProvider(provider);
    setByokReasoningModel(workspace.byok_reasoning_model ?? catalog.defaultReasoningModel);
    setByokFastModel(workspace.byok_fast_model ?? catalog.defaultFastModel);
  }, [workspace]);

  const loadPersonaExamples = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoadingExamples(true);
    try {
      const items = await apiFetch('/api/chat/persona-examples', {
        workspaceId,
        schema: PersonaExamplesResponseSchema,
      });
      setPersonaExamples(items);
      setChatMemoryAvailable(true);
    } catch (err) {
      if (isApiClientError(err) && err.status === 404) {
        // Endpoint GET /api/chat/persona-examples diaktifkan pada branch Dev 1 (V2-D1-01).
        setChatMemoryAvailable(false);
      }
    } finally {
      setIsLoadingExamples(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadPersonaExamples();
  }, [loadPersonaExamples]);

  const handleAddFact = () => {
    const cleaned = factDraft.trim();
    if (!cleaned) return;
    if (knowledgeFacts.length >= 25) {
      toast.info('Maksimal 25 fakta perusahaan.');
      return;
    }
    setKnowledgeFacts((prev) => [...prev, cleaned]);
    setFactDraft('');
  };

  const handleAddForbiddenRule = () => {
    const cleaned = ruleDraft.trim();
    if (!cleaned) return;
    if (forbiddenRules.length >= 15) {
      toast.info('Maksimal 15 aturan pantangan.');
      return;
    }
    setForbiddenRules((prev) => [...prev, cleaned]);
    setRuleDraft('');
  };

  const handleDeletePersonaExample = async (exampleId: string) => {
    if (!workspaceId) return;
    try {
      await apiFetch(`/api/chat/persona-examples/${encodeURIComponent(exampleId)}`, {
        method: 'DELETE',
        workspaceId,
      });
      setPersonaExamples((prev) => prev.filter((item) => item.id !== exampleId));
      toast.success('Contoh gaya dihapus dari memori AI.');
    } catch (err) {
      toast.error(isApiClientError(err) ? err.message : 'Gagal menghapus contoh memori.');
    }
  };

  const persistFeedbackMemories = async (
    nextMemories: SearchFeedbackMemory[],
    successMsg: string,
  ) => {
    if (!workspaceId) return;
    setIsSavingFeedback(true);
    try {
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_context_json: {
            search_feedback_memories: nextMemories,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      setFeedbackMemories(nextMemories);
      await refreshWorkspace();
      toast.success(successMsg);
    } catch (err) {
      toast.error(isApiClientError(err) ? err.message : 'Gagal menyimpan memori feedback.');
    } finally {
      setIsSavingFeedback(false);
    }
  };

  const handleAddFeedbackMemory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const company = fbCompany.trim();
    const note = fbNote.trim();
    if (!company) {
      toast.error('Isi nama perusahaan atau tipe bisnis yang dinilai.');
      return;
    }
    if (note.length < 3) {
      toast.error('Tulis catatan feedback minimal 3 karakter.');
      return;
    }
    const entry: SearchFeedbackMemory = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `fb-${Date.now()}`,
      company_name: company,
      rating: fbRating,
      note,
      created_at: new Date().toISOString(),
    };
    const nextList = [entry, ...feedbackMemories].slice(0, 50);
    await persistFeedbackMemories(
      nextList,
      'Feedback ditambahkan ke Memori AI untuk pencarian berikutnya.',
    );
    setFbCompany('');
    setFbRating(8);
    setFbNote('');
  };

  const handleDeleteFeedbackMemory = async (id: string) => {
    const nextList = feedbackMemories.filter((item) => item.id !== id);
    await persistFeedbackMemories(nextList, 'Catatan feedback dihapus dari memori AI.');
  };

  const personaPagination = usePagination(personaExamples, 5);
  const feedbackPagination = usePagination(feedbackMemories, 5);

  const handleSystemProviderChange = (nextProvider: SystemProvider) => {
    const catalog = BYOK_PROVIDER_CATALOG[nextProvider];
    setSystemProvider(nextProvider);
    setSystemReasoningModel(catalog.defaultReasoningModel);
    setSystemFastModel(catalog.defaultFastModel);
    setByokError(null);
  };

  const handleByokProviderChange = (nextProvider: ByokProvider) => {
    const catalog = BYOK_PROVIDER_CATALOG[nextProvider];
    setByokProvider(nextProvider);
    setByokReasoningModel(catalog.defaultReasoningModel);
    setByokFastModel(catalog.defaultFastModel);
    setTestResult(null);
    setByokError(null);
  };

  const handleLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      toast.error('Format logo harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error('Ukuran berkas logo maksimal 3 MB.');
      return;
    }
    try {
      const dataUrl = await compressLogoToDataUrl(file);
      if (dataUrl.length > 380_000) {
        toast.error('Logo terlalu besar setelah dikompresi. Gunakan gambar lebih sederhana.');
        return;
      }
      setCompanyLogoDataUrl(dataUrl);
      toast.success('Logo perusahaan siap disimpan. Klik Simpan Profil & Konteks AI.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      if (logoInputRef.current) {
        logoInputRef.current.value = '';
      }
    }
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) return;
    setProfileError(null);
    setIsSavingProfile(true);
    try {
      const nextFacts = factDraft.trim()
        ? [...knowledgeFacts, factDraft.trim()]
        : knowledgeFacts;

      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_name: businessName.trim(),
          business_type: businessType.trim(),
          owner_name: ownerName.trim(),
          contact_info: contactInfo.trim(),
          test_email: testEmail.trim() || null,
          business_context_json: {
            business_role: businessRole,
            business_summary: businessSummary.trim(),
            value_proposition: valueProposition.trim(),
            operating_region: operatingRegion.trim(),
            ideal_partner_criteria: idealPartnerCriteria.trim(),
            budget_or_order_range: budgetOrOrderRange.trim(),
            communication_tone: communicationTone,
            knowledge_facts: nextFacts,
            company_logo_data_url: companyLogoDataUrl,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      setFactDraft('');
      await refreshWorkspace();
      toast.success('Profil dan konteks bisnis AI berhasil disimpan.');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan profil bisnis.';
      setProfileError(message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePersona = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) return;
    setPersonaError(null);
    setIsSavingPersona(true);
    try {
      const nextRules = ruleDraft.trim()
        ? [...forbiddenRules, ruleDraft.trim()]
        : forbiddenRules;

      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          chat_persona_config_json: {
            tone: chatTone,
            response_length: chatLength,
            default_goal: chatGoal,
            custom_instructions: chatInstructions.trim(),
            forbidden_rules: nextRules,
          },
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      setRuleDraft('');
      await refreshWorkspace();
      toast.success('Persona dan aturan chat AI berhasil diperbarui.');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan persona chat AI.';
      setPersonaError(message);
    } finally {
      setIsSavingPersona(false);
    }
  };

  const handleTestConnection = async () => {
    if (!workspaceId) return;
    if (!byokApiKey.trim()) {
      setByokError('Masukkan API Key baru terlebih dahulu untuk menjalankan Test Connection.');
      return;
    }

    setByokError(null);
    setTestResult(null);
    setIsTestingLlm(true);
    try {
      const result = await apiFetch('/api/workspace/settings/test-llm', {
        method: 'POST',
        workspaceId,
        body: {
          provider: byokProvider,
          apiKey: byokApiKey.trim(),
          model: byokFastModel.trim() || BYOK_PROVIDER_CATALOG[byokProvider].defaultFastModel,
        },
        schema: TestLlmResponseSchema,
      });
      setTestResult(result);
      if (result.supportsJson) {
        toast.success(
          `Koneksi ${BYOK_PROVIDER_CATALOG[byokProvider].label} valid (${result.latencyMs} ms).`,
        );
      } else {
        toast.info('Koneksi berhasil, tetapi model belum mengembalikan JSON terstruktur.');
      }
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menguji koneksi LLM.';
      setByokError(message);
    } finally {
      setIsTestingLlm(false);
    }
  };

  const handleSaveByok = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) return;
    if (!byokApiKey.trim() && !workspace?.byok_api_key_masked) {
      setByokError('Masukkan API Key Anda terlebih dahulu untuk mengaktifkan mode API Key Sendiri.');
      return;
    }

    setByokError(null);
    setIsSavingByok(true);
    try {
      const catalog = BYOK_PROVIDER_CATALOG[byokProvider];
      const body: Record<string, unknown> = {
        byok_enabled: true,
        byok_provider: byokProvider,
        byok_reasoning_model: byokReasoningModel.trim() || catalog.defaultReasoningModel,
        byok_fast_model: byokFastModel.trim() || catalog.defaultFastModel,
      };
      if (byokApiKey.trim()) {
        body.byok_api_key = byokApiKey.trim();
      }

      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body,
        schema: WorkspaceSettingsResponseSchema,
      });
      setByokApiKey('');
      await refreshWorkspace();
      toast.success(`API Key Sendiri aktif (${catalog.label}).`);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan konfigurasi BYOK.';
      setByokError(message);
    } finally {
      setIsSavingByok(false);
    }
  };

  const handleSaveSystemAi = async () => {
    if (!workspaceId) return;
    setByokError(null);
    setIsSavingByok(true);
    try {
      const catalog = BYOK_PROVIDER_CATALOG[systemProvider];
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          byok_enabled: false,
          byok_provider: systemProvider,
          byok_reasoning_model: systemReasoningModel.trim() || catalog.defaultReasoningModel,
          byok_fast_model: systemFastModel.trim() || catalog.defaultFastModel,
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      setTestResult(null);
      setAiSourceMode('SYSTEM');
      await refreshWorkspace();
      toast.success(`AI Sistem aktif menggunakan ${catalog.label}.`);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan pilihan AI sistem.';
      setByokError(message);
    } finally {
      setIsSavingByok(false);
    }
  };

  const systemCatalog = BYOK_PROVIDER_CATALOG[systemProvider];
  const byokCatalog = BYOK_PROVIDER_CATALOG[byokProvider];
  const systemReasoningOptions = ensureModelInList(
    systemCatalog.recommendedReasoningModels,
    systemReasoningModel,
  );
  const systemFastOptions = ensureModelInList(
    systemCatalog.recommendedFastModels,
    systemFastModel,
  );
  const byokReasoningOptions = ensureModelInList(
    byokCatalog.recommendedReasoningModels,
    byokReasoningModel,
  );
  const byokFastOptions = ensureModelInList(
    byokCatalog.recommendedFastModels,
    byokFastModel,
  );

  if (!workspaceId) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[32px]">
            Workspace &amp;{' '}
            <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
              BYOK Settings
            </span>
          </h1>
          <p className="text-sm text-ink-secondary">
            Atur identitas bisnis pengirim, konteks AI, persona chat WhatsApp, dan API Key pribadi Anda.
          </p>
        </div>

        <section aria-labelledby="settings-signin-heading">
          <h2 id="settings-signin-heading" className="sr-only">
            Status Sesi Workspace
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>Sesi Workspace Belum Aktif</CardTitle>
              <CardDescription>
                Masuk terlebih dahulu lewat 1-Click Judge Login atau akun Anda untuk mengelola pengaturan workspace.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link to="/login">Masuk ke TemuinRekan</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[32px]">
            Workspace &amp;{' '}
            <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
              BYOK
            </span>
          </h1>
        </div>
      </div>

      {isLoading && !workspace ? (
        <Card>
          <CardContent className="space-y-4 pt-6" role="status" aria-label="Memuat pengaturan">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="profile" className="w-full min-w-0">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
            <TabsTrigger value="profile" className="gap-2">
              <Building2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Profil &amp; Konteks AI</span>
            </TabsTrigger>
            <TabsTrigger value="persona" className="gap-2">
              <MessageSquareText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Persona &amp; Memori Chat AI</span>
            </TabsTrigger>
            <TabsTrigger value="feedback" className="gap-2">
              <Star className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Memori Feedback Pengguna
                {feedbackMemories.length > 0 ? ` (${feedbackMemories.length})` : ''}
              </span>
            </TabsTrigger>
            <TabsTrigger value="byok" className="gap-2">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>API Key &amp; BYOK</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: PROFIL & KONTEKS BISNIS AI */}
          <TabsContent value="profile">
            <h2 className="sr-only">Pengaturan Profil dan Konteks Bisnis AI</h2>
            <Card>
              <CardHeader>
                <CardTitle>Profil Usaha &amp; Konteks AI</CardTitle>
                <CardDescription>
                  Data ini otomatis dibaca oleh Orchestrator, Auditor, Document Agent, Outreach Agent, dan AI Chat Co-Pilot.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
                  {profileError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <p className="min-w-0 break-words">{profileError}</p>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(55,53,47,0.08)] pb-5">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[rgba(55,53,47,0.12)] bg-white p-1.5">
                        {companyLogoDataUrl ? (
                          <img
                            src={companyLogoDataUrl}
                            alt="Logo perusahaan"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ImagePlus
                            className="h-5 w-5 text-ink-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-ink-primary">
                          Logo Perusahaan (Kop Proposal PDF)
                        </p>
                        <p className="text-xs text-ink-muted">
                          Ditampilkan otomatis pada kop surat Proposal AI PDF (PNG/JPG, maks. 3 MB).
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => void handleLogoFileChange(e)}
                        className="sr-only"
                        aria-label="Unggah logo perusahaan"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isSavingProfile}
                        onClick={() => logoInputRef.current?.click()}
                        className="rounded-full"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{companyLogoDataUrl ? 'Ganti Logo' : 'Unggah Logo'}</span>
                      </Button>
                      {companyLogoDataUrl ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSavingProfile}
                          onClick={() => setCompanyLogoDataUrl(null)}
                          className="rounded-full text-ink-muted hover:text-status-dangerText"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="set-business-name">Nama Bisnis</Label>
                      <Input
                        id="set-business-name"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        required
                        disabled={isSavingProfile}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="set-business-type">Bidang Usaha</Label>
                      <Input
                        id="set-business-type"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        required
                        disabled={isSavingProfile}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="set-owner-name">Nama Pemilik / PIC</Label>
                      <Input
                        id="set-owner-name"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        required
                        disabled={isSavingProfile}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="set-contact-info">Kontak Resmi</Label>
                      <Input
                        id="set-contact-info"
                        value={contactInfo}
                        onChange={(e) => setContactInfo(e.target.value)}
                        required
                        disabled={isSavingProfile}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="set-test-email">Email Uji Sandbox (Opsional)</Label>
                      <Input
                        id="set-test-email"
                        type="email"
                        placeholder="juri@contoh.id"
                        value={testEmail}
                        onChange={(e) => setTestEmail(e.target.value)}
                        disabled={isSavingProfile}
                      />
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="set-business-role">Peran B2B Perusahaan</Label>
                      <Select
                        value={businessRole}
                        onValueChange={(v) => setBusinessRole(v as BusinessRole)}
                        disabled={isSavingProfile}
                      >
                        <SelectTrigger id="set-business-role">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_OPTIONS.map((opt) => (
                            <SelectItem key={opt.id} value={opt.id}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="set-comm-tone">Gaya Komunikasi Bawaan</Label>
                      <Select
                        value={communicationTone}
                        onValueChange={(v) => setCommunicationTone(v as CommunicationTone)}
                        disabled={isSavingProfile}
                      >
                        <SelectTrigger id="set-comm-tone">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COMM_TONE_OPTIONS.map((opt) => (
                            <SelectItem key={opt.id} value={opt.id}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="set-summary">Ringkasan Usaha &amp; Produk/Jasa</Label>
                      <Textarea
                        id="set-summary"
                        rows={3}
                        value={businessSummary}
                        onChange={(e) => setBusinessSummary(e.target.value)}
                        placeholder="Jelaskan profil dan layanan utama usaha Anda."
                        disabled={isSavingProfile}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="set-value-prop">Keunggulan / Value Proposition</Label>
                      <Textarea
                        id="set-value-prop"
                        rows={3}
                        value={valueProposition}
                        onChange={(e) => setValueProposition(e.target.value)}
                        placeholder="Keunggulan perusahaan saat menawarkan kerja sama ke mitra."
                        disabled={isSavingProfile}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="set-region">Wilayah Operasi</Label>
                      <Input
                        id="set-region"
                        value={operatingRegion}
                        onChange={(e) => setOperatingRegion(e.target.value)}
                        placeholder="Contoh: Bandar Lampung dan Provinsi Lampung"
                        disabled={isSavingProfile}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="set-budget">Estimasi Volume / Anggaran Kerja Sama</Label>
                      <Input
                        id="set-budget"
                        value={budgetOrOrderRange}
                        onChange={(e) => setBudgetOrOrderRange(e.target.value)}
                        placeholder="Contoh: Rp 15-50 juta/bulan (termin 14-30 hari)"
                        disabled={isSavingProfile}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="set-criteria">Kriteria Mitra Ideal</Label>
                    <Textarea
                      id="set-criteria"
                      rows={2}
                      value={idealPartnerCriteria}
                      onChange={(e) => setIdealPartnerCriteria(e.target.value)}
                      placeholder="Kriteria mitra yang diprioritaskan AI saat menilai kandidat."
                      disabled={isSavingProfile}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="set-fact-draft">
                      Fakta &amp; FAQ Resmi Perusahaan (Referensi Anti-Halusinasi AI)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="set-fact-draft"
                        value={factDraft}
                        onChange={(e) => setFactDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddFact();
                          }
                        }}
                        placeholder="Tambah poin fakta, kebijakan, jam operasional, atau syarat legalitas..."
                        disabled={isSavingProfile}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleAddFact}
                        disabled={isSavingProfile}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah</span>
                      </Button>
                    </div>
                    {knowledgeFacts.length > 0 ? (
                      <ul className="space-y-1.5 pt-1">
                        {knowledgeFacts.map((fact, idx) => (
                          <li
                            key={`${fact}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl bg-panel-muted px-3 py-2 text-xs text-ink-primary"
                          >
                            <span className="min-w-0 flex-1 break-words">{fact}</span>
                            <button
                              type="button"
                              aria-label={`Hapus fakta ${idx + 1}`}
                              onClick={() =>
                                setKnowledgeFacts((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white hover:text-status-dangerText"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={isSavingProfile}>
                      {isSavingProfile ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Menyimpan Profil &amp; Konteks...</span>
                        </>
                      ) : (
                        <span>Simpan Profil &amp; Konteks AI</span>
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: PERSONA & MEMORI CHAT AI */}
          <TabsContent value="persona">
            <h2 className="sr-only">Pengaturan Persona dan Memori Chat WhatsApp AI</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-7">
                <CardHeader>
                  <CardTitle>Persona Balas Chat WhatsApp AI</CardTitle>
                  <CardDescription>
                    Atur gaya bahasa, panjang jawaban, tujuan balasan, serta pantangan untuk AI Chat Co-Pilot.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleSavePersona(e)} className="space-y-4">
                    {personaError ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <p className="min-w-0 break-words">{personaError}</p>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="set-chat-tone">Gaya Bahasa</Label>
                        <Select
                          value={chatTone}
                          onValueChange={(v) => setChatTone(v as ChatPersonaTone)}
                          disabled={isSavingPersona}
                        >
                          <SelectTrigger id="set-chat-tone">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CHAT_TONE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.id} value={opt.id}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="set-chat-length">Panjang Balasan</Label>
                        <Select
                          value={chatLength}
                          onValueChange={(v) => setChatLength(v as ChatResponseLength)}
                          disabled={isSavingPersona}
                        >
                          <SelectTrigger id="set-chat-length">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CHAT_LENGTH_OPTIONS.map((opt) => (
                              <SelectItem key={opt.id} value={opt.id}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="set-chat-goal">Tujuan Bawaan</Label>
                        <Select
                          value={chatGoal}
                          onValueChange={(v) => setChatGoal(v as ChatDefaultGoal)}
                          disabled={isSavingPersona}
                        >
                          <SelectTrigger id="set-chat-goal">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CHAT_GOAL_OPTIONS.map((opt) => (
                              <SelectItem key={opt.id} value={opt.id}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="set-chat-instructions">Instruksi Persona Khusus</Label>
                      <Textarea
                        id="set-chat-instructions"
                        rows={3}
                        value={chatInstructions}
                        onChange={(e) => setChatInstructions(e.target.value)}
                        placeholder="Contoh: Sapa dengan Bapak/Ibu, hindari bahasa kaku, akhiri dengan usulan jadwal singkat."
                        disabled={isSavingPersona}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="set-rule-draft">Aturan Pantangan (Guardrails)</Label>
                      <div className="flex gap-2">
                        <Input
                          id="set-rule-draft"
                          value={ruleDraft}
                          onChange={(e) => setRuleDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddForbiddenRule();
                            }
                          }}
                          placeholder="Contoh: Jangan menjanjikan diskon di atas 5% tanpa konfirmasi pemilik."
                          disabled={isSavingPersona}
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleAddForbiddenRule}
                          disabled={isSavingPersona}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          <span>Tambah</span>
                        </Button>
                      </div>

                      {forbiddenRules.length > 0 ? (
                        <ul className="space-y-1.5 pt-1">
                          {forbiddenRules.map((rule, idx) => (
                            <li
                              key={`${rule}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-xl bg-pastel-butter/50 px-3 py-2 text-xs text-[#5C430B]"
                            >
                              <span className="min-w-0 flex-1 break-words">{rule}</span>
                              <button
                                type="button"
                                aria-label={`Hapus pantangan ${idx + 1}`}
                                onClick={() =>
                                  setForbiddenRules((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5C430B]/70 transition-colors hover:bg-white hover:text-status-dangerText"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button type="submit" disabled={isSavingPersona}>
                        {isSavingPersona ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Menyimpan Persona...</span>
                          </>
                        ) : (
                          <span>Simpan Persona Chat AI</span>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card className="min-w-0 border-[rgba(55,53,47,0.06)] bg-panel-muted shadow-none lg:col-span-5">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">Memori Gaya yang Dipelajari</CardTitle>
                    <Badge variant="pastelSage" className="font-mono text-[11px]">
                      {personaExamples.length} contoh
                    </Badge>
                  </div>
                  <CardDescription>
                    Hasil koreksi balasan Anda di AI Chat Co-Pilot disimpan di sini sebagai contoh gaya otomatis.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {isLoadingExamples ? (
                    <div className="space-y-2.5" role="status" aria-label="Memuat memori gaya">
                      <Skeleton className="h-20 w-full rounded-2xl" />
                      <Skeleton className="h-20 w-full rounded-2xl" />
                    </div>
                  ) : !chatMemoryAvailable ? (
                    <div className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 text-xs leading-relaxed text-ink-secondary">
                      Pengaturan persona Anda sudah tersimpan dan siap dipakai. Daftar contoh gaya hasil looping chat akan muncul otomatis di sini setelah endpoint <code className="font-mono">/api/chat/persona-examples</code> aktif (V2-D1-01).
                    </div>
                  ) : personaExamples.length === 0 ? (
                    <div className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 text-xs leading-relaxed text-ink-secondary">
                      Belum ada contoh gaya tersimpan. Edit balasan AI di tab AI Chat Co-Pilot pada{' '}
                      <Link to="/inbox" className="font-semibold text-primary underline">
                        Sandbox Inbox
                      </Link>{' '}
                      lalu aktifkan opsi Ajarkan ke AI.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {personaPagination.paginatedItems.map((ex) => (
                        <div
                          key={ex.id}
                          className="space-y-2 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-3.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-ink-muted">
                              Pelanggan: &ldquo;{ex.customer_message}&rdquo;
                            </p>
                            <button
                              type="button"
                              aria-label="Hapus contoh memori"
                              onClick={() => void handleDeletePersonaExample(ex.id)}
                              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-panel-muted hover:text-status-dangerText"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <p className="rounded-xl bg-panel-muted p-2.5 text-ink-primary">
                            {ex.user_final_reply}
                          </p>
                          {ex.learned_style_note ? (
                            <p className="font-mono text-[11px] text-primary-hover">
                              Pola: {ex.learned_style_note}
                            </p>
                          ) : null}
                        </div>
                      ))}
                      <PaginationBar
                        currentPage={personaPagination.currentPage}
                        totalPages={personaPagination.totalPages}
                        onPageChange={personaPagination.setCurrentPage}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TAB 4: MEMORI FEEDBACK PENGGUNA */}
          <TabsContent value="feedback">
            <h2 className="sr-only">Memori Feedback Pengguna untuk AI</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-5">
                <CardHeader>
                  <CardTitle>Tambah Catatan Feedback AI</CardTitle>
                  <CardDescription>
                    Beri nilai 1-10 bintang dan catatan teks agar AI tahu bisnis seperti apa yang cocok atau harus dihindari pada pencarian berikutnya.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleAddFeedbackMemory(e)} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="fb-company">Nama Bisnis / Kategori Target</Label>
                      <Input
                        id="fb-company"
                        placeholder="Contoh: Apotek Eceran Maju Jaya atau Pabrik PBF Resmi"
                        value={fbCompany}
                        onChange={(e) => setFbCompany(e.target.value)}
                        disabled={isSavingFeedback}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label>Nilai Kecocokan (1-10 Bintang)</Label>
                        <span className="font-mono text-xs font-semibold text-primary">
                          {fbRating}/10
                        </span>
                      </div>
                      <div
                        className="grid grid-cols-5 gap-1.5"
                        role="radiogroup"
                        aria-label="Nilai bintang 1 sampai 10"
                      >
                        {Array.from({ length: 10 }, (_, idx) => idx + 1).map((val) => {
                          const filled = val <= fbRating;
                          const selected = val === fbRating;
                          return (
                            <button
                              key={val}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={isSavingFeedback}
                              onClick={() => setFbRating(val)}
                              className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl border font-mono text-xs font-medium transition-colors ${
                                selected
                                  ? 'border-primary bg-pastel-sage/75 text-rail'
                                  : filled
                                    ? 'border-amber-200 bg-amber-50/70 text-ink-primary'
                                    : 'border-[rgba(55,53,47,0.1)] bg-white text-ink-muted hover:bg-panel-muted'
                              }`}
                            >
                              <Star
                                className={`h-3 w-3 ${
                                  filled ? 'fill-amber-400 text-amber-500' : 'text-ink-muted/50'
                                }`}
                                aria-hidden="true"
                              />
                              <span>{val}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="fb-note">Catatan untuk AI</Label>
                      <Textarea
                        id="fb-note"
                        rows={3}
                        placeholder="Contoh: Jangan rekomendasikan apotek eceran kecil; prioritaskan distributor resmi yang punya stok obat lengkap."
                        value={fbNote}
                        onChange={(e) => setFbNote(e.target.value)}
                        disabled={isSavingFeedback}
                        required
                      />
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button type="submit" disabled={isSavingFeedback}>
                        {isSavingFeedback ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Menyimpan...</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Simpan ke Memori AI</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card className="min-w-0 border-[rgba(55,53,47,0.06)] bg-panel-muted shadow-none lg:col-span-7">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">Daftar Memori Feedback Tersimpan</CardTitle>
                    <Badge variant="pastelSage" className="font-mono text-[11px]">
                      {feedbackMemories.length} catatan
                    </Badge>
                  </div>
                  <CardDescription>
                    Seluruh catatan di bawah otomatis disuntikkan ke Agen AI saat pencarian, penilaian, dan pembuatan dokumen. Hapus catatan yang sudah tidak relevan.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {feedbackMemories.length === 0 ? (
                    <div className="rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-5 text-xs leading-relaxed text-ink-secondary">
                      Belum ada feedback pencarian tersimpan. Anda bisa memberi nilai 1-10 bintang dan catatan langsung dari halaman{' '}
                      <Link to="/leads" className="font-semibold text-primary underline">
                        Central CRM
                      </Link>{' '}
                      atau menambahkan manual lewat formulir di sebelah kiri.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {feedbackPagination.paginatedItems.map((item) => (
                        <div
                          key={item.id}
                          className="space-y-2 rounded-2xl border border-[rgba(55,53,47,0.08)] bg-white p-4 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-semibold text-ink-primary">
                                  {item.company_name}
                                </p>
                                <Badge
                                  variant={
                                    item.rating >= 7
                                      ? 'pastelSage'
                                      : item.rating >= 4
                                        ? 'pastelButter'
                                        : 'danger'
                                  }
                                  className="font-mono text-[11px]"
                                >
                                  <Star
                                    className="h-3 w-3 fill-amber-400 text-amber-500"
                                    aria-hidden="true"
                                  />
                                  <span>{item.rating}/10</span>
                                </Badge>
                              </div>
                              <p className="font-mono text-[11px] text-ink-muted">
                                {new Intl.DateTimeFormat('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }).format(new Date(item.created_at))}
                              </p>
                            </div>

                            <button
                              type="button"
                              aria-label={`Hapus feedback ${item.company_name}`}
                              disabled={isSavingFeedback}
                              onClick={() => void handleDeleteFeedbackMemory(item.id)}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-panel-muted hover:text-status-dangerText disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <p className="rounded-xl bg-panel-muted p-3 text-xs leading-relaxed text-ink-primary">
                            {item.note}
                          </p>
                        </div>
                      ))}

                      <PaginationBar
                        currentPage={feedbackPagination.currentPage}
                        totalPages={feedbackPagination.totalPages}
                        onPageChange={feedbackPagination.setCurrentPage}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TAB 3: API KEY & BYOK */}
          <TabsContent value="byok">
            <h2 className="sr-only">Pengaturan Sumber AI dan API Key</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-8">
                <CardHeader>
                  <CardTitle>Sumber AI &amp; Bring Your Own Key (BYOK)</CardTitle>
                  <CardDescription>
                    Pilih menggunakan AI bawaan sistem atau masukkan API Key pribadi Anda sendiri.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                    role="group"
                    aria-label="Pilihan sumber AI"
                  >
                    <button
                      type="button"
                      aria-pressed={aiSourceMode === 'SYSTEM'}
                      disabled={isSavingByok || isTestingLlm}
                      onClick={() => {
                        setAiSourceMode('SYSTEM');
                        setByokError(null);
                      }}
                      className={`flex min-h-[72px] cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                        aiSourceMode === 'SYSTEM'
                          ? 'border-primary bg-pastel-sage/55 shadow-surface-1'
                          : 'border-[rgba(55,53,47,0.1)] bg-white hover:bg-panel-muted'
                      }`}
                    >
                      <Sparkles
                        className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-primary">
                          Disediakan oleh Sistem
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Pilih Google Gemini atau DeepSeek bawaan tanpa perlu API Key.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={aiSourceMode === 'BYOK'}
                      disabled={isSavingByok || isTestingLlm}
                      onClick={() => {
                        setAiSourceMode('BYOK');
                        setByokError(null);
                      }}
                      className={`flex min-h-[72px] cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                        aiSourceMode === 'BYOK'
                          ? 'border-primary bg-pastel-sage/55 shadow-surface-1'
                          : 'border-[rgba(55,53,47,0.1)] bg-white hover:bg-panel-muted'
                      }`}
                    >
                      <KeyRound
                        className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-primary">
                          API Key Sendiri (BYOK)
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Pilih provider LLM dan model sesuai API Key pribadi Anda.
                        </p>
                      </div>
                    </button>
                  </div>

                  {byokError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <p className="min-w-0 break-words">{byokError}</p>
                    </div>
                  ) : null}

                  {aiSourceMode === 'SYSTEM' ? (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="sys-provider">Provider LLM Sistem</Label>
                        <Select
                          value={systemProvider}
                          onValueChange={(value) =>
                            handleSystemProviderChange(value as SystemProvider)
                          }
                          disabled={isSavingByok}
                        >
                          <SelectTrigger id="sys-provider">
                            <SelectValue placeholder="Pilih provider sistem" />
                          </SelectTrigger>
                          <SelectContent>
                            {SYSTEM_PROVIDERS.map((providerId) => (
                              <SelectItem key={providerId} value={providerId}>
                                {BYOK_PROVIDER_CATALOG[providerId].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="sys-reasoning-model">
                            Model Reasoning (Orchestrator, Auditor, Dokumen)
                          </Label>
                          <Select
                            value={systemReasoningModel}
                            onValueChange={setSystemReasoningModel}
                            disabled={isSavingByok}
                          >
                            <SelectTrigger id="sys-reasoning-model" className="font-mono text-xs">
                              <SelectValue placeholder="Pilih model reasoning" />
                            </SelectTrigger>
                            <SelectContent>
                              {systemReasoningOptions.map((model) => (
                                <SelectItem key={model} value={model} className="font-mono text-xs">
                                  {model}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="sys-fast-model">
                            Model Fast (Outreach, Revisi &amp; Chat)
                          </Label>
                          <Select
                            value={systemFastModel}
                            onValueChange={setSystemFastModel}
                            disabled={isSavingByok}
                          >
                            <SelectTrigger id="sys-fast-model" className="font-mono text-xs">
                              <SelectValue placeholder="Pilih model fast" />
                            </SelectTrigger>
                            <SelectContent>
                              {systemFastOptions.map((model) => (
                                <SelectItem key={model} value={model} className="font-mono text-xs">
                                  {model}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          onClick={() => void handleSaveSystemAi()}
                          disabled={isSavingByok}
                        >
                          {isSavingByok ? (
                            <>
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Menyimpan...</span>
                            </>
                          ) : (
                            <span>Simpan Pilihan AI Sistem</span>
                          )}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSaveByok(e)} className="space-y-4">
                      {testResult ? (
                        <div
                          role="status"
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 text-xs ${
                            testResult.supportsJson
                              ? 'border-status-routeBorder bg-status-routeBg/55 text-status-routeText'
                              : 'border-status-cautionBorder bg-status-cautionBg/60 text-status-cautionText'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 font-medium">
                            <CheckCircle2
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>
                              {testResult.supportsJson
                                ? 'Koneksi valid dan mendukung output JSON terstruktur.'
                                : 'API Key valid, tetapi model tidak mengembalikan JSON murni.'}
                            </span>
                          </span>
                          <span className="font-mono tabular-nums">{testResult.latencyMs} ms</span>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="byok-provider">Provider LLM</Label>
                          <Select
                            value={byokProvider}
                            onValueChange={(value) =>
                              handleByokProviderChange(value as ByokProvider)
                            }
                            disabled={isSavingByok || isTestingLlm}
                          >
                            <SelectTrigger id="byok-provider">
                              <SelectValue placeholder="Pilih provider" />
                            </SelectTrigger>
                            <SelectContent>
                              {BYOK_PROVIDERS.map((providerId) => (
                                <SelectItem key={providerId} value={providerId}>
                                  {BYOK_PROVIDER_CATALOG[providerId].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="byok-api-key">API Key Sendiri</Label>
                          <Input
                            id="byok-api-key"
                            type="password"
                            autoComplete="off"
                            placeholder={
                              workspace?.byok_api_key_masked
                                ? `Tersimpan: ${workspace.byok_api_key_masked}`
                                : byokCatalog.apiKeyPlaceholder
                            }
                            value={byokApiKey}
                            onChange={(e) => {
                              setByokApiKey(e.target.value);
                              setTestResult(null);
                            }}
                            disabled={isSavingByok || isTestingLlm}
                          />
                          {workspace?.byok_api_key_masked ? (
                            <p className="text-xs text-ink-muted">
                              Tersimpan:{' '}
                              <code className="font-mono text-ink-primary">
                                {workspace.byok_api_key_masked}
                              </code>
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="byok-reasoning-model">
                            Model Reasoning (Orchestrator, Auditor, Dokumen)
                          </Label>
                          <Select
                            value={byokReasoningModel}
                            onValueChange={setByokReasoningModel}
                            disabled={isSavingByok || isTestingLlm}
                          >
                            <SelectTrigger id="byok-reasoning-model" className="font-mono text-xs">
                              <SelectValue placeholder="Pilih model reasoning" />
                            </SelectTrigger>
                            <SelectContent>
                              {byokReasoningOptions.map((model) => (
                                <SelectItem key={model} value={model} className="font-mono text-xs">
                                  {model}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="byok-fast-model">
                            Model Fast (Outreach, Revisi &amp; Chat)
                          </Label>
                          <Select
                            value={byokFastModel}
                            onValueChange={setByokFastModel}
                            disabled={isSavingByok || isTestingLlm}
                          >
                            <SelectTrigger id="byok-fast-model" className="font-mono text-xs">
                              <SelectValue placeholder="Pilih model fast" />
                            </SelectTrigger>
                            <SelectContent>
                              {byokFastOptions.map((model) => (
                                <SelectItem key={model} value={model} className="font-mono text-xs">
                                  {model}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleTestConnection()}
                          disabled={isTestingLlm || isSavingByok}
                        >
                          {isTestingLlm ? (
                            <>
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Menguji Koneksi...</span>
                            </>
                          ) : (
                            <span>Test Connection</span>
                          )}
                        </Button>
                        <Button type="submit" disabled={isSavingByok || isTestingLlm}>
                          {isSavingByok ? (
                            <>
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Menyimpan API Key...</span>
                            </>
                          ) : (
                            <span>Aktifkan &amp; Simpan API Key</span>
                          )}
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>

              <Card className="min-w-0 border-[rgba(55,53,47,0.06)] bg-panel-muted shadow-none lg:col-span-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2.5">
                    <FeatureIcon name="feature-byok-vault" size={20} />
                    <span>Ringkasan AI Aktif</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="rounded-2xl border border-[rgba(55,53,47,0.06)] bg-white p-3">
                    <p className="text-ink-muted">Model Reasoning</p>
                    <p className="mt-0.5 font-mono font-medium text-ink-primary">
                      {aiSourceMode === 'BYOK' ? byokReasoningModel : systemReasoningModel}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[rgba(55,53,47,0.06)] bg-white p-3">
                    <p className="text-ink-muted">Model Fast</p>
                    <p className="mt-0.5 font-mono font-medium text-ink-primary">
                      {aiSourceMode === 'BYOK' ? byokFastModel : systemFastModel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-ink-muted">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-primary"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>API Key pribadi terenkripsi AES-256-GCM</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
