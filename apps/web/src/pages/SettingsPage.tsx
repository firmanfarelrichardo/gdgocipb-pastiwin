import {
  BYOK_PROVIDERS,
  BYOK_PROVIDER_CATALOG,
  SYSTEM_DEFAULT_MODELS,
  TestLlmResponseSchema,
  WorkspaceSettingsResponseSchema,
  type ByokProvider,
  type TestLlmResponse,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

export function SettingsPage() {
  const { workspaceId, workspace, modelSource, isLoading, refreshWorkspace } = useWorkspace();

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [testEmail, setTestEmail] = useState('');

  const [byokProvider, setByokProvider] = useState<ByokProvider>('openai');
  const [byokApiKey, setByokApiKey] = useState('');
  const [byokReasoningModel, setByokReasoningModel] = useState(
    BYOK_PROVIDER_CATALOG.openai.defaultReasoningModel,
  );
  const [byokFastModel, setByokFastModel] = useState(BYOK_PROVIDER_CATALOG.openai.defaultFastModel);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingByok, setIsSavingByok] = useState(false);
  const [isTestingLlm, setIsTestingLlm] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [byokError, setByokError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TestLlmResponse | null>(null);

  useEffect(() => {
    if (!workspace) return;
    setBusinessName(workspace.business_name);
    setBusinessType(workspace.business_type);
    setOwnerName(workspace.owner_name);
    setContactInfo(workspace.contact_info);
    setTestEmail(workspace.test_email ?? '');

    const provider: ByokProvider = workspace.byok_provider ?? 'openai';
    const catalog = BYOK_PROVIDER_CATALOG[provider];
    setByokProvider(provider);
    setByokReasoningModel(workspace.byok_reasoning_model ?? catalog.defaultReasoningModel);
    setByokFastModel(workspace.byok_fast_model ?? catalog.defaultFastModel);
  }, [workspace]);

  const handleProviderChange = (nextProvider: ByokProvider) => {
    const catalog = BYOK_PROVIDER_CATALOG[nextProvider];
    setByokProvider(nextProvider);
    setByokReasoningModel(catalog.defaultReasoningModel);
    setByokFastModel(catalog.defaultFastModel);
    setTestResult(null);
    setByokError(null);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) return;
    setProfileError(null);
    setIsSavingProfile(true);
    try {
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_name: businessName.trim(),
          business_type: businessType.trim(),
          owner_name: ownerName.trim(),
          contact_info: contactInfo.trim(),
          test_email: testEmail.trim() || null,
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      await refreshWorkspace();
      toast.success('Profil bisnis dan email uji berhasil disimpan.');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan profil bisnis.';
      setProfileError(message);
    } finally {
      setIsSavingProfile(false);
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
        toast.success(`Koneksi ${BYOK_PROVIDER_CATALOG[byokProvider].label} valid (${result.latencyMs} ms).`);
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
    setByokError(null);
    setIsSavingByok(true);
    try {
      const body: Record<string, unknown> = {
        byok_enabled: true,
        byok_provider: byokProvider,
        byok_reasoning_model: byokReasoningModel.trim() || null,
        byok_fast_model: byokFastModel.trim() || null,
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
      toast.success(`BYOK aktif menggunakan ${BYOK_PROVIDER_CATALOG[byokProvider].label}.`);
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan konfigurasi BYOK.';
      setByokError(message);
    } finally {
      setIsSavingByok(false);
    }
  };

  const handleRevertToSystemAi = async () => {
    if (!workspaceId) return;
    setByokError(null);
    setIsSavingByok(true);
    try {
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: { byok_enabled: false },
        schema: WorkspaceSettingsResponseSchema,
      });
      setTestResult(null);
      await refreshWorkspace();
      toast.success('Sumber AI dikembalikan ke System AI (DeepSeek + fallback Gemini).');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal kembali ke System AI.';
      setByokError(message);
    } finally {
      setIsSavingByok(false);
    }
  };

  const activeCatalog = BYOK_PROVIDER_CATALOG[byokProvider];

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
            Atur identitas bisnis pengirim, alamat email uji Sandbox, dan API Key pribadi Anda.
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
                Masuk terlebih dahulu lewat 1-Click Judge Login atau akun Anda untuk mengelola
                pengaturan workspace.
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
              BYOK Settings
            </span>
          </h1>
          <p className="text-sm text-ink-secondary">
            Kelola profil bisnis pengirim, alamat email uji, serta kunci API LLM terenkripsi
            AES-256-GCM.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge variant={modelSource === 'BYOK' ? 'info' : 'plain'} className="font-mono">
            {modelSource === 'BYOK' ? 'Mode Aktif: BYOK' : 'Mode Aktif: System AI'}
          </Badge>
          <Badge variant="outline" className="font-mono text-[11px]">
            {workspaceId}
          </Badge>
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
          <TabsList className="w-full justify-start sm:w-auto">
            <TabsTrigger value="profile" className="gap-2">
              <Building2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Profil Bisnis &amp; Email Uji</span>
            </TabsTrigger>
            <TabsTrigger value="byok" className="gap-2">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>API Key &amp; Custom Model (BYOK)</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <h2 className="sr-only">Pengaturan Profil Bisnis dan Email Uji</h2>
            <Card>
              <CardHeader>
                <CardTitle>Profil Bisnis Pengirim</CardTitle>
                <CardDescription>
                  Dipakai sebagai identitas resmi pada dokumen kerja sama (.docx / PDF) dan draf
                  pesan penawaran.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
                  {profileError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <p className="min-w-0 break-words">{profileError}</p>
                    </div>
                  ) : null}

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

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                  </div>

                  <Separator />

                  <div className="space-y-1.5">
                    <Label htmlFor="set-test-email">Email Uji Sandbox (test_email, Opsional)</Label>
                    <Input
                      id="set-test-email"
                      type="email"
                      placeholder="juri@contoh.id"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      disabled={isSavingProfile}
                    />
                    <p className="text-xs leading-relaxed text-ink-muted">
                      Jika diisi dan opsi kirim salinan dicentang di Batch Approval Gate, sistem
                      hanya mengirim email uji ke alamat ini (tidak pernah mengirim ke bisnis Google
                      Places).
                    </p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={isSavingProfile}>
                      {isSavingProfile ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                          <span>Menyimpan Profil...</span>
                        </>
                      ) : (
                        <span>Simpan Perubahan Profil</span>
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="byok">
            <h2 className="sr-only">Pengaturan API Key dan Model BYOK</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-8">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>Bring Your Own Key (BYOK)</CardTitle>
                      <CardDescription>
                        Gunakan API Key dan model AI pilihan Anda sendiri. Sesi BYOK bebas batas
                        kuota harian System AI.
                      </CardDescription>
                    </div>
                    {workspace?.byok_enabled ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleRevertToSystemAi()}
                        disabled={isSavingByok || isTestingLlm}
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Kembali ke System AI</span>
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleSaveByok(e)} className="space-y-4">
                    {byokError ? (
                      <div
                        role="alert"
                        className="space-y-3 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <p className="min-w-0 break-words">{byokError}</p>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleRevertToSystemAi()}
                          disabled={isSavingByok}
                        >
                          Kembali ke System AI
                        </Button>
                      </div>
                    ) : null}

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
                          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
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
                          onValueChange={(value) => handleProviderChange(value as ByokProvider)}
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
                        <Label htmlFor="byok-api-key">API Key</Label>
                        <Input
                          id="byok-api-key"
                          type="password"
                          autoComplete="off"
                          placeholder={
                            workspace?.byok_api_key_masked
                              ? `Tersimpan: ${workspace.byok_api_key_masked}`
                              : activeCatalog.apiKeyPlaceholder
                          }
                          value={byokApiKey}
                          onChange={(e) => {
                            setByokApiKey(e.target.value);
                            setTestResult(null);
                          }}
                          disabled={isSavingByok || isTestingLlm}
                        />
                        <p className="text-xs text-ink-muted">
                          {workspace?.byok_api_key_masked ? (
                            <>
                              Key aktif tersimpan:{' '}
                              <code className="font-mono text-ink-primary">
                                {workspace.byok_api_key_masked}
                              </code>
                              . Kosongkan jika hanya mengubah model.
                            </>
                          ) : (
                            'Kunci dienkripsi AES-256-GCM sebelum disimpan dan tidak pernah ditampilkan penuh.'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="byok-reasoning-model">
                          Model Reasoning (Orchestrator, Auditor, Dokumen)
                        </Label>
                        <Input
                          id="byok-reasoning-model"
                          className="font-mono text-xs"
                          value={byokReasoningModel}
                          onChange={(e) => setByokReasoningModel(e.target.value)}
                          disabled={isSavingByok || isTestingLlm}
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeCatalog.recommendedReasoningModels.map((model) => (
                            <button
                              key={model}
                              type="button"
                              onClick={() => setByokReasoningModel(model)}
                              className="rounded-[6px] border border-[rgba(55,53,47,0.12)] bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-primary/40 hover:bg-brand-tint hover:text-primary-hover"
                            >
                              {model}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="byok-fast-model">Model Fast (Outreach &amp; Revisi)</Label>
                        <Input
                          id="byok-fast-model"
                          className="font-mono text-xs"
                          value={byokFastModel}
                          onChange={(e) => setByokFastModel(e.target.value)}
                          disabled={isSavingByok || isTestingLlm}
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeCatalog.recommendedFastModels.map((model) => (
                            <button
                              key={model}
                              type="button"
                              onClick={() => setByokFastModel(model)}
                              className="rounded-[6px] border border-[rgba(55,53,47,0.12)] bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-primary/40 hover:bg-brand-tint hover:text-primary-hover"
                            >
                              {model}
                            </button>
                          ))}
                        </div>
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
                            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                            <span>Menguji Koneksi...</span>
                          </>
                        ) : (
                          <span>Test Connection</span>
                        )}
                      </Button>
                      <Button type="submit" disabled={isSavingByok || isTestingLlm}>
                        {isSavingByok ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                            <span>Menyimpan BYOK...</span>
                          </>
                        ) : (
                          <span>Aktifkan &amp; Simpan BYOK</span>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card className="min-w-0 lg:col-span-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                    <span>Konfigurasi System AI</span>
                  </CardTitle>
                  <CardDescription>
                    Mesin default saat BYOK tidak aktif.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-3">
                    <p className="text-ink-muted">Tier 2 (Reasoning)</p>
                    <p className="mt-0.5 font-mono font-medium text-ink-primary">
                      {SYSTEM_DEFAULT_MODELS.reasoning}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-3">
                    <p className="text-ink-muted">Tier 1 (Fast Worker)</p>
                    <p className="mt-0.5 font-mono font-medium text-ink-primary">
                      {SYSTEM_DEFAULT_MODELS.fast}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[rgba(55,53,47,0.08)] bg-surface-subtle p-3">
                    <p className="text-ink-muted">Tier 3 (Circuit Breaker &gt; 15 dtk)</p>
                    <p className="mt-0.5 font-mono font-medium text-ink-primary">
                      {SYSTEM_DEFAULT_MODELS.fallback}
                    </p>
                  </div>
                  <div className="flex items-start gap-2 pt-1 text-ink-muted">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
                    <p className="leading-relaxed">
                      Semua kunci BYOK disimpan terenkripsi AES-256-GCM (random 12-byte IV) di sisi
                      server.
                    </p>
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
