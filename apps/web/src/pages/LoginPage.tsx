import {
  WorkspaceAuthSessionResponseSchema,
  type WorkspaceAuthSessionResponse,
} from '@temuinrekan/shared';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandLogo, FeatureIcon } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

const DEMO_EMAIL = 'juri.demo@temuinrekan.id';
const DEMO_PASSWORD = 'TechLeague2026!';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useWorkspace();

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBusinessName, setRegBusinessName] = useState('');

  const [isJudgeLoading, setIsJudgeLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const completeSession = async (
    session: WorkspaceAuthSessionResponse,
    targetPath: '/dashboard' | '/onboarding',
    successMessage: string,
  ) => {
    await setSession(session.workspaceId, session.workspace);
    toast.success(successMessage);
    navigate(targetPath);
  };

  const handleJudgeLogin = async () => {
    setErrorMessage(null);
    setIsJudgeLoading(true);
    try {
      const session = await apiFetch('/api/workspace/judge-login', {
        method: 'POST',
        workspaceId: null,
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await completeSession(
        session,
        '/dashboard',
        `Workspace juri terisolasi siap (${session.workspaceId}).`,
      );
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal membuat sesi demo juri.';
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsJudgeLoading(false);
    }
  };

  const handleStandardLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const session = await apiFetch('/api/workspace/auth/login', {
        method: 'POST',
        workspaceId: null,
        body: { email: loginEmail.trim(), password: loginPassword },
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await completeSession(session, '/dashboard', 'Berhasil masuk ke workspace.');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal masuk dengan akun tersebut.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const session = await apiFetch('/api/workspace/auth/register', {
        method: 'POST',
        workspaceId: null,
        body: {
          email: regEmail.trim(),
          password: regPassword,
          ...(regBusinessName.trim() ? { business_name: regBusinessName.trim() } : {}),
        },
        schema: WorkspaceAuthSessionResponseSchema,
      });
      await completeSession(
        session,
        '/onboarding',
        'Akun berhasil dibuat. Lengkapi profil bisnis atau lewati ke Dashboard.',
      );
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Registrasi akun gagal.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fillDemoCredentials = () => {
    setActiveTab('login');
    setLoginEmail(DEMO_EMAIL);
    setLoginPassword(DEMO_PASSWORD);
    setErrorMessage(null);
    toast.info('Kredensial demo diisi ke form login.');
  };

  const busy = isJudgeLoading || isSubmitting;

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-ink-primary">
      {/* Ambient botanical glow defined in docs/Design.md Section 2B for Public & Showcase Mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-8 h-80 w-80 rounded-full bg-[#B5D98C] opacity-[0.17] blur-[80px]" />
        <div className="absolute right-0 top-1/4 h-96 w-96 rounded-full bg-[#8CC5A6] opacity-[0.16] blur-[80px]" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-[#C6E4F1] opacity-[0.16] blur-[80px]" />
        <div className="editorial-grain absolute inset-0 opacity-[0.05]" />
      </div>

      <header className="relative z-10 border-b border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex min-w-0 items-center rounded-[8px] py-1 focus-visible:outline-none"
          >
            <BrandLogo size="sm" />
          </Link>
          <Button asChild variant="secondary" size="sm">
            <Link to="/">Kembali ke Beranda</Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch gap-6 rounded-[28px] bg-rail p-3 shadow-surface-2 lg:grid-cols-12 lg:gap-0 lg:p-3">
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            className="flex min-w-0 flex-col justify-between space-y-6 p-4 text-rail-ink sm:p-6 lg:col-span-5 lg:p-7"
          >
            <div className="space-y-3">
              <h1 className="font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.025em] text-white sm:text-[38px]">
                Kualifikasi mitra B2B dengan{' '}
                <span className="italic text-[#B5D98C]">kendali penuh</span> manusia.
              </h1>
              <p className="text-sm text-rail-muted">
                Workspace terisolasi per sesi, 3 mode dokumen, dan BYOK terenkripsi.
              </p>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-white p-5 text-ink-primary shadow-surface-1">
                <div className="flex items-center gap-3">
                  <FeatureIcon name="feature-judge-isolation" framed size={24} />
                  <h2 className="text-[15px] font-semibold text-ink-primary">
                    Akses Instan Dewan Juri
                  </h2>
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="mt-4 w-full rounded-full"
                  onClick={() => void handleJudgeLogin()}
                  disabled={busy}
                >
                  {isJudgeLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                      <span>Menyiapkan Workspace Demo...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Masuk sebagai Juri (1-Click)</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-rail-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-rail-muted">
                    <KeyRound className="h-3.5 w-3.5 text-[#B5D98C]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Akun Demo Standar</span>
                  </p>
                  <button
                    type="button"
                    className="inline-flex min-h-[32px] items-center rounded-full bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
                    onClick={fillDemoCredentials}
                    disabled={busy}
                  >
                    Isi ke Form Login
                  </button>
                </div>
                <dl className="mt-2.5 grid grid-cols-1 gap-1.5 font-mono text-xs sm:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-white/10 bg-rail px-2.5 py-2">
                    <dt className="text-[11px] text-rail-muted">Email</dt>
                    <dd className="truncate font-medium text-white">{DEMO_EMAIL}</dd>
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/10 bg-rail px-2.5 py-2">
                    <dt className="text-[11px] text-rail-muted">Password</dt>
                    <dd className="truncate font-medium text-white">{DEMO_PASSWORD}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
            className="flex min-w-0 lg:col-span-7"
          >
            <Card className="flex w-full flex-col justify-center rounded-[22px] border-0 shadow-none">
              <CardHeader>
                <CardTitle>Masuk atau Daftar</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {errorMessage ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <p className="min-w-0 break-words">{errorMessage}</p>
                  </div>
                ) : null}

                <Tabs
                  value={activeTab}
                  onValueChange={(value) => {
                    setActiveTab(value as 'login' | 'register');
                    setErrorMessage(null);
                  }}
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="login">Masuk Akun</TabsTrigger>
                    <TabsTrigger value="register">Daftar Baru</TabsTrigger>
                  </TabsList>

                  <TabsContent value="login">
                    <form onSubmit={(e) => void handleStandardLogin(e)} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="login-email">Email Bisnis</Label>
                        <Input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          placeholder="juri.demo@temuinrekan.id"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          required
                          disabled={busy}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="login-password">Kata Sandi</Label>
                        <Input
                          id="login-password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Masukkan kata sandi"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          required
                          disabled={busy}
                        />
                      </div>

                      <Button type="submit" variant="secondary" className="w-full" disabled={busy}>
                        {isSubmitting && activeTab === 'login' ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                            <span>Memverifikasi Akun...</span>
                          </>
                        ) : (
                          <span>Masuk ke Workspace</span>
                        )}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="register">
                    <form onSubmit={(e) => void handleRegister(e)} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="register-business">Nama Bisnis (Opsional)</Label>
                        <Input
                          id="register-business"
                          type="text"
                          placeholder="Contoh: Apotek Sehat Lampung"
                          value={regBusinessName}
                          onChange={(e) => setRegBusinessName(e.target.value)}
                          disabled={busy}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="register-email">Email Bisnis</Label>
                        <Input
                          id="register-email"
                          type="email"
                          autoComplete="email"
                          placeholder="nama@bisnisanda.id"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          required
                          disabled={busy}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="register-password">Kata Sandi</Label>
                        <Input
                          id="register-password"
                          type="password"
                          autoComplete="new-password"
                          placeholder="Minimal 8 karakter"
                          minLength={8}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                          disabled={busy}
                        />
                      </div>

                      <Button type="submit" variant="secondary" className="w-full" disabled={busy}>
                        {isSubmitting && activeTab === 'register' ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                            <span>Mendaftarkan...</span>
                          </>
                        ) : (
                          <span>Buat Akun</span>
                        )}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </motion.section>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[rgba(55,53,47,0.08)] bg-white/70">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-ink-muted sm:px-6 lg:px-8">
          <span>TemuinRekan | Sistem Operasi Multi-Agen B2B</span>
          <span className="font-mono">Tech League 2026</span>
        </div>
      </footer>
    </div>
  );
}
