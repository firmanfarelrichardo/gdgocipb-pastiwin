import { MotionConfig } from 'motion/react';
import { Link, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { WorkspaceProvider } from '@/hooks/useWorkspace';
import { DemoDataProvider } from '@/mocks/demoStore';
import { ApprovalsPage } from '@/pages/ApprovalsPage';
import { CommandCenterPage } from '@/pages/CommandCenterPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DocumentPreviewPage } from '@/pages/DocumentPreviewPage';
import { DocumentsLibraryPage } from '@/pages/DocumentsLibraryPage';
import { InboxPage } from '@/pages/InboxPage';
import { LandingPage } from '@/pages/LandingPage';
import { LeadDetailPage } from '@/pages/LeadDetailPage';
import { LeadsDirectoryPage } from '@/pages/LeadsDirectoryPage';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { RunDetailPage } from '@/pages/RunDetailPage';
import { RunsHistoryPage } from '@/pages/RunsHistoryPage';
import { SettingsPage } from '@/pages/SettingsPage';

function NotFoundPage() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <p className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">
        404 Not Found
      </p>
      <h1 className="mt-2 font-serif text-3xl font-medium tracking-[-0.02em] text-ink-primary">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        Rute yang dibuka berada di luar 14 halaman resmi TemuinRekan.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/">Kembali ke Beranda</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/dashboard">Buka Dashboard</Link>
        </Button>
      </div>
    </main>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceProvider>
        <DemoDataProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />

            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/command-center" element={<CommandCenterPage />} />
              <Route path="/runs" element={<RunsHistoryPage />} />
              <Route path="/runs/:id" element={<RunDetailPage />} />
              <Route path="/leads" element={<LeadsDirectoryPage />} />
              <Route path="/leads/:id" element={<LeadDetailPage />} />
              <Route path="/documents" element={<DocumentsLibraryPage />} />
              <Route path="/documents/:id" element={<DocumentPreviewPage />} />
              <Route path="/approvals" element={<ApprovalsPage />} />
              <Route path="/inbox" element={<InboxPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <Toaster />
        </DemoDataProvider>
      </WorkspaceProvider>
    </MotionConfig>
  );
}
