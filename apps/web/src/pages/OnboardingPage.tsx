import { WorkspaceSettingsResponseSchema } from '@temuinrekan/shared';
import { AlertCircle, Building2, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/useWorkspace';
import { apiFetch, isApiClientError } from '@/lib/api';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { workspaceId, workspace, isLoading, refreshWorkspace } = useWorkspace();

  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace) return;
    setBusinessName(workspace.business_name);
    setBusinessType(workspace.business_type);
    setOwnerName(workspace.owner_name);
    setContactInfo(workspace.contact_info);
  }, [workspace]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!workspaceId) {
      setErrorMessage('Belum ada sesi workspace aktif. Masuk terlebih dahulu.');
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await apiFetch('/api/workspace/settings', {
        method: 'PATCH',
        workspaceId,
        body: {
          business_name: businessName.trim(),
          business_type: businessType.trim(),
          owner_name: ownerName.trim(),
          contact_info: contactInfo.trim(),
        },
        schema: WorkspaceSettingsResponseSchema,
      });
      await refreshWorkspace();
      toast.success('Profil bisnis disimpan.');
      navigate('/dashboard');
    } catch (err) {
      const message = isApiClientError(err) ? err.message : 'Gagal menyimpan profil bisnis.';
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-background text-ink-primary">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 top-12 h-72 w-72 rounded-full bg-[#B5D98C] opacity-[0.16] blur-[80px]" />
        <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-[#8CC5A6] opacity-[0.16] blur-[80px]" />
      </div>

      <header className="relative z-10 border-b border-[rgba(55,53,47,0.08)] bg-[#F5F9F4]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5 rounded-[8px] py-1 focus-visible:outline-none"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary font-serif text-sm font-semibold text-white shadow-surface-1">
              TR
            </span>
            <span className="truncate font-serif text-lg font-medium tracking-[-0.02em]">
              TemuinRekan
            </span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/dashboard">Lewati ke Dashboard</Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-8 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
          className="w-full min-w-0 space-y-6"
        >
          <div className="space-y-2">
            <Badge variant="default">Langkah 1 dari 1 (Opsional)</Badge>
            <h1 className="font-serif text-[28px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[34px]">
              Lengkapi identitas{' '}
              <span className="italic text-primary underline decoration-brand-highlight decoration-4 underline-offset-4">
                bisnis pengirim
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Identitas ini otomatis dipakai oleh Document Agent pada kop proposal PDF, variabel
              template <code className="font-mono text-xs">.docx</code>, dan draf pesan penawaran.
            </p>
          </div>

          <section aria-labelledby="onboarding-form-heading">
            <h2 id="onboarding-form-heading" className="sr-only">
              Formulir Profil Bisnis
            </h2>
            <Card className="shadow-surface-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                <span>Profil Usaha Anda</span>
              </CardTitle>
              <CardDescription>
                Anda dapat memperbarui informasi ini kapan saja di halaman Workspace &amp; BYOK
                Settings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!workspaceId ? (
                <div
                  role="alert"
                  className="space-y-3 rounded-xl border border-status-cautionBorder bg-status-cautionBg/60 p-4 text-sm text-status-cautionText"
                >
                  <p>
                    Belum ada sesi workspace aktif. Masuk lewat 1-Click Judge Login atau akun Anda
                    terlebih dahulu.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/login">Buka Halaman Login</Link>
                  </Button>
                </div>
              ) : isLoading && !workspace ? (
                <div className="space-y-4" role="status" aria-label="Memuat profil workspace">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                  {errorMessage ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerBg/60 p-3.5 text-sm text-status-dangerText"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <p className="min-w-0 break-words">{errorMessage}</p>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-business-name">Nama Bisnis / Perusahaan</Label>
                      <Input
                        id="onb-business-name"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="Apotek Sehat Lampung"
                        required
                        disabled={isSaving}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-business-type">Bidang Usaha</Label>
                      <Input
                        id="onb-business-type"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        placeholder="Apotek & Kesehatan"
                        required
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-owner-name">Nama Pemilik / PIC</Label>
                      <Input
                        id="onb-owner-name"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Budi Santoso"
                        required
                        disabled={isSaving}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-contact-info">Kontak Resmi</Label>
                      <Input
                        id="onb-contact-info"
                        value={contactInfo}
                        onChange={(e) => setContactInfo(e.target.value)}
                        placeholder="0812-3456-7890 | halo@apoteksehat.id"
                        required
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                    <Button asChild variant="secondary" disabled={isSaving}>
                      <Link to="/dashboard">Lewati</Link>
                    </Button>
                    <Button type="submit" disabled={isSaving}>
                      {isSaving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <span>Simpan &amp; Masuk Dashboard</span>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
          </section>
        </motion.div>
      </main>
    </div>
  );
}
