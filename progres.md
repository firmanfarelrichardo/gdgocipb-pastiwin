# Laporan Progres Tim TemuinRekan (3 Fullstack Developer)

* **Waktu Pemeriksaan:** 20 Desember 2026, 20.24 WIB
* **Branch Kerja Utama Tim:** `develop` (`origin/develop` di commit `557d2e2`)
* **Acuan Dokumen:** `docs/TASKS.md` (v1.2), `docs/TEAM_TASKS_AND_BRANCHES.md`, `docs/TECH_SPEC.md` (v1.1), `docs/API_CONTRACT.md` (v1.1), `docs/Design.md` (v1.1)
* **Target Code Freeze:** 6 Januari 2027, 23.59 WIB (target unggah aman <= 18.00 WIB; sisa waktu 17 hari)

---

## 1. Ringkasan Progres Keseluruhan (Acuan Branch `develop`)

| Slot | Nama Anggota | Tugas Selesai | Tugas Parsial | Branch Selesai / Total | Halaman FE Final | Endpoint API Aktif | Status Saat Ini |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Bersama** | Semua Anggota | 0 / 1 | 1 (`S0-01`) | - | - | - | Dev 1 sudah diisi; slot Dev 2 & Dev 3 serta `.env` bersama belum lengkap |
| **Dev 1** | **Firman Farel Richardo** | **1 / 10** (`D1-01`) | 0 | **1 / 7** | 0 / 5 (5 placeholder) | 1 / 9 (`GET /health`) | **M0A LULUS** di `develop`; siap lanjut `feat/d1-workspace-shell` (`D1-02`) |
| **Dev 2** | `[ISI_NAMA_DEV_2]` *(Ramadhani Ahmad / Fayiz Akbar)* | 0 / 11 | 0 | 0 / 7 | 0 / 5 (5 placeholder) | 0 / 7 | Siap langsung checkout dari `develop` untuk `feat/d2-rubric-sse-schemas-directory` |
| **Dev 3** | `[ISI_NAMA_DEV_3]` *(Ramadhani Ahmad / Fayiz Akbar)* | 0 / 11 | 0 | 0 / 7 | 0 / 4 (4 placeholder) | 0 / 9 | Siap langsung mulai `feat/d3-supabase-schema-seed` (`D3-01`) & `D3-02` dari `develop` |
| **QA & Submission** | Semua Anggota | 0 / 12 | 0 | 0 / 2 | - | - | Menunggu Sprint 2 & 3 |
| **Total Inti** | **3 Fullstack Dev** | **1 / 45** | **1 parsial** | **1 / 23** | **0 / 14 final** *(14 placeholder aktif)* | **1 / 25** | **M0A Lulus -> Fokus M0B (21 Des 21.00 WIB)** |

*(Catatan: Di luar 45 tugas inti Fase 0 s.d. Submission, terdapat 2 tugas pasca Code Freeze `POST-01` dan `POST-02`.)*

---

## 2. Status Milestone & Tenggat

| Milestone | Target Waktu | Status | Bukti & Catatan Kondisi Nyata |
| :--- | :--- | :--- | :--- |
| **M0A: Repo Jalan** | 20 Des 2026, 18.00 WIB | **LULUS** | `D1-01` (`chore/d1-monorepo-bootstrap`) sudah ter-merge ke `origin/develop` (`d3ecaec` -> `557d2e2`). Monorepo (`packages/shared`, `apps/api`, `apps/web`), `GET /health`, 17 komponen shadcn/ui, dan 14 route placeholder siap dipakai seluruh tim via `npm run dev`. |
| **M0B: Fondasi Siap** | 21 Des 2026, 21.00 WIB | **BERJALAN** | Sisa ~24 jam. Target Gelombang 2 di `develop`: `D1-02`, `D2-01`+`D2-02`, `D3-01`, dan `D3-02`. |
| **M1: 7 Halaman E2E** | 25 Des 2026, 21.00 WIB | Belum Mulai | Menunggu fondasi M0B selesai. |
| **M2: Feature Freeze** | 31 Des 2026, 18.00 WIB | Belum Mulai | Seluruh 14 halaman & pipeline multi-agen belum dibangun. |
| **M3: Submission Ready** | 5 Jan 2027, 22.00 WIB | Belum Mulai | QA lintas slice, Proposal Teknis, Poster, dan Video Demo belum dimulai. |
| **M4: Code Freeze** | 6 Jan 2027, 23.59 WIB | Belum Mulai | Target unggah 5 berkas Preliminary <= 18.00 WIB. |

---

## 3. Audit Kondisi Git & Catatan Kebersihan Repo

| Branch | Commit Terakhir | Status & Keterangan |
| :--- | :--- | :--- |
| `develop` (`origin/develop`) | `557d2e2` | **Branch utama integrasi tim.** Sudah memuat `D1-01` (`3aea88c`), penetapan Dev 1 (`ccb7603`), serta 1 commit cache Vite (`557d2e2`). |
| `chore/d1-monorepo-bootstrap` (`origin/...`) | `d3ecaec` | Sudah masuk penuh ke `develop`; aman dihapus setelah tim sepakat agar daftar branch tetap rapi. |
| `main` (`origin/main`, `origin/HEAD`) | `ccb7603` | Saat ini masih menjadi default branch remote GitHub (`origin/HEAD -> origin/main`) dan belum berisi kode `develop` (dapat dijadikan branch rilis/produksi nanti saat deploy atau sinkronisasi). |
| `origin/vibecoder1` | `27e4c4a` | Branch lama dokumentasi awal; opsional dihapus jika sudah tidak dipakai. |

### Hal yang Perlu Diselesaikan Segera
1. **Kebersihan cache Vite & sinkronisasi dokumen (SELESAI di `develop`):** Tracking `apps/web/.vite/` sudah dihapus dari Git, `.vite/` sudah ditambahkan ke `.gitignore`, serta acuan branch `main` pada `docs/TASKS.md` dan `docs/TEAM_TASKS_AND_BRANCHES.md` sudah diselaraskan ke `develop`.
2. **Penetapan Slot Tim & `.env` (`S0-01`):** Isi `[ISI_NAMA_DEV_2]` dan `[ISI_NAMA_DEV_3]` di `docs/TASKS.md` dan `docs/TEAM_TASKS_AND_BRANCHES.md` (antara **Ramadhani Ahmad** dan **Fayiz Akbar**), serta bagikan kredensial Supabase/API key lewat kanal privat tim.
3. **Default Branch GitHub (opsional):** Saat ini `origin/HEAD` masih menunjuk `origin/main`; ubah default branch GitHub ke `develop` jika ingin PR dan `git clone` otomatis mengarah ke `develop`.

---

## 4. Rincian Progres per Developer

### A. Dev 1: Firman Farel Richardo (Platform, Akses, BYOK & LLM Engine)

* **Domain:** 5 halaman (`/`, `/login`, `/onboarding`, `/dashboard`, `/settings`) + `AppLayout`, 9 endpoint API, monorepo, middleware keamanan, AES-256-GCM, `llmRouter.ts`, deploy backend.
* **Progres saat ini:** **1 / 10 tugas selesai** di `develop`.

| ID | Fase | Branch Resmi | Status | Keterangan / Bukti |
| :--- | :--- | :--- | :--- | :--- |
| `D1-01` | Fase 0 | `chore/d1-monorepo-bootstrap` | **SELESAI** | Sudah masuk `origin/develop` (`3aea88c` -> `d3ecaec`): monorepo `npm workspaces`, `@temuinrekan/shared`, `.env.example`, `LICENSE`, Express + `GET /health` + Helmet/CORS/error handler (13/13 test pass), Vite + React 18 + Tailwind + `motion` + token `Design.md` + 17 komponen shadcn/ui + 14 route placeholder. |
| `D1-02` | Fase 0 | `feat/d1-workspace-shell` | **Berikutnya** | Target M0B (21 Des 21.00 WIB): `workspaceSchemas.ts`, konstanta BYOK & `MAX_CANDIDATES_PER_RUN = 5`, `api.ts`, `useWorkspace.ts`, `AppLayout.tsx`. |
| `D1-03` | Sprint 1 | `feat/d1-security-middleware-crypto` | Belum Mulai | `middleware/workspace.ts`, `middleware/rateLimit.ts`, `lib/crypto.ts`. |
| `D1-04` | Sprint 1 | `feat/d1-llm-router` | Belum Mulai | **Kritis bagi Dev 2 & Dev 3:** v1 (DeepSeek + Zod retry) ditargetkan merge 22 Des; full 5 provider + Gemini fallback 24 Des. |
| `D1-05` | Sprint 1 | `feat/d1-workspace-api-auth-settings` | Belum Mulai | 8 endpoint `routes/workspace.ts` (butuh `seedWorkspace` dari Dev 3 `D3-01`). |
| `D1-06` | Sprint 1 | `feat/d1-workspace-api-auth-settings` | Belum Mulai | Halaman `/login`, `/onboarding`, `/settings` terhubung E2E. |
| `D1-07` | Sprint 2 | `feat/d1-dashboard-landing` | Belum Mulai | Halaman `/dashboard`. |
| `D1-08` | Sprint 2 | `feat/d1-dashboard-landing` | Belum Mulai | Halaman publik `/` (Landing Page). |
| `D1-09` | Sprint 2 | `chore/d1-backend-deploy-hardening` | Belum Mulai | Deploy `apps/api` ke Railway / Google Cloud Run + SSE anti-buffering. |
| `D1-10` | Sprint 3 | `chore/d1-backend-deploy-hardening` | Belum Mulai | Hardening keamanan, uptime monitor `/health`, audit responsif 5 halaman. |

**Aksi Berikutnya (Dev 1):**
1. Commit & push pembersihan `.vite/` + sinkronisasi dokumen ke `origin/develop` (opsional hapus branch `chore/d1-monorepo-bootstrap` yang sudah ter-merge).
2. Buat branch `feat/d1-workspace-shell` dari `develop` dan tuntaskan `D1-02` sebelum 21 Des 21.00 WIB.

---

### B. Dev 2: `[ISI_NAMA_DEV_2]` (Discovery, Pipeline Multi-Agen, Trace & CRM)

* **Domain:** 5 halaman (`/command-center`, `/runs`, `/runs/:id`, `/leads`, `/leads/:id`), 7 endpoint API, `placesClient.ts`, `simulatedDirectory.json` (40 bisnis), `sseBroker.ts`, Orchestrator + Auditor + `toolRegistry.ts` + `pipeline.ts`, prompt tuning & benchmark.
* **Progres saat ini:** **0 / 11 tugas selesai** (5 file halaman placeholder sudah siap di `develop`).

| ID | Fase | Branch Resmi | Status | Keterangan / Prasyarat |
| :--- | :--- | :--- | :--- | :--- |
| `D2-01` | Fase 0 | `feat/d2-rubric-sse-schemas-directory` | **Berikutnya** | Target M0B (21 Des 21.00 WIB): `rubricAuditSchemas.ts` (`discriminatedUnion` + `min_rating`), `sseSchemas.ts` (7 event), 3 preset & `DEFAULT_SCORE_THRESHOLD = 65` di `constants.ts`, fixture `apps/web/src/mocks/sampleRun.ts`. |
| `D2-02` | Fase 0 | `feat/d2-rubric-sse-schemas-directory` | **Berikutnya** | Target M0B (21 Des 21.00 WIB): `apps/api/src/data/simulatedDirectory.json` (40 bisnis B2B sintetis + distractor + ulasan untuk `evidence`). |
| `D2-03` | Sprint 1 | `feat/d2-places-sse-broker` | Belum Mulai | `placesClient.ts` (cache 24 jam + fallback) & `sseBroker.ts` (butuh tabel `places_cache` dari `D3-01`). |
| `D2-04` | Sprint 1 | `feat/d2-orchestrator-auditor-agents` | Belum Mulai | `orchestrator.ts` & `auditorAgent.ts` (butuh `D1-04` v1). |
| `D2-05` | Sprint 1 | `feat/d2-crm-leads-fullstack` | Belum Mulai | `routes/leads.ts` (`GET /api/leads`, `GET /api/leads/:id`). |
| `D2-06` | Sprint 1 | `feat/d2-crm-leads-fullstack` | Belum Mulai | Komponen `RubricCard`, `StatusBadge`, `ScoreBadge`, `TracePanel` + halaman `/leads` (ekspor CSV/JSON) & `/leads/:id`. |
| `D2-07` | Sprint 2 | `feat/d2-agent-pipeline-api` | Belum Mulai | `toolRegistry.ts` (tepat 7 tool, tanpa tool kirim FR-03) & `pipeline.ts` (maks. 5 kandidat, konkurensi 3). |
| `D2-08` | Sprint 2 | `feat/d2-agent-pipeline-api` | Belum Mulai | `routes/agents.ts` (4 endpoint + SSE `?workspaceId=`) & `POST /api/leads/custom`. |
| `D2-09` | Sprint 2 | `feat/d2-command-center-runs-ui` | Belum Mulai | `useAgentStream.ts` + halaman `/command-center` (memasang `<DocumentModePicker />` dari `D3-06`). |
| `D2-10` | Sprint 2 | `feat/d2-command-center-runs-ui` | Belum Mulai | Halaman `/runs` & `/runs/:id` (Replay Trace tanpa call LLM). |
| `D2-11` | Sprint 3 | `fix/d2-prompt-tuning-benchmark` | Belum Mulai | Prompt tuning 3 preset x 3 mode, benchmark durasi (< 45 detik) & biaya, rekaman trace Preset 1 untuk `D3-11`, audit responsif 5 halaman. |

**Aksi Berikutnya (Dev 2):**
1. Tarik `develop` terbaru (`git checkout develop && git pull origin develop && npm install`), pastikan `npm run dev` berjalan.
2. Buat branch `feat/d2-rubric-sse-schemas-directory` dari `develop` dan tuntaskan `D2-01` + `D2-02` sebelum 21 Des 21.00 WIB.

---

### C. Dev 3: `[ISI_NAMA_DEV_3]` (Database, Dokumen 3 Mode, Outreach & Approval Gate)

* **Domain:** 4 halaman (`/documents`, `/documents/:id`, `/approvals`, `/inbox`) + `<DocumentModePicker />`, 9 endpoint API, setup Supabase (`schema.sql` 7 tabel + RLS *deny-all*, 2 bucket, `seed.ts`), `docProcessor.ts` (3 mode + 2 berkas contoh), Document + Outreach Agent, Hard Lock FR-03/FR-04, Resend opsional, deploy frontend Vercel.
* **Progres saat ini:** **0 / 11 tugas selesai** (folder `supabase/` belum ada; 4 file halaman placeholder sudah siap di `develop`).

| ID | Fase | Branch Resmi | Status | Keterangan / Prasyarat |
| :--- | :--- | :--- | :--- | :--- |
| `D3-01` | Fase 0 | `feat/d3-supabase-schema-seed` | **Berikutnya (Kritis)** | Target M0B (<= 21 Des 21.00 WIB): Setup proyek Supabase, `supabase/schema.sql` (7 tabel + 5 index + RLS *deny-all* + 2 bucket Storage), akun demo `juri.demo@temuinrekan.id`, dan `supabase/seed.ts` (`seedWorkspace` idempoten). |
| `D3-02` | Fase 0 | `feat/d3-doc-schemas-ui-templates` | **Berikutnya** | Target M0B (21 Des 21.00 WIB): `docOutreachSchemas.ts`, `agentSchemas.ts` re-export, rentang harga Mode 3, komponen `EmptyState`/`LoadingSkeleton`/`ErrorAlert`, dan 2 file contoh `.docx` & `.pdf`. |
| `D3-03` | Sprint 1 | `feat/d3-doc-processor-upload-api` | Belum Mulai | `docProcessor.ts` (Mode 1 `pdf-parse`, Mode 2 `docxtemplater`+`pizzip`, Mode 3 `@react-pdf/renderer` `ProposalPdfDocument.tsx`). |
| `D3-04` | Sprint 1 | `feat/d3-doc-processor-upload-api` | Belum Mulai | `routes/documents.ts` (`POST /upload`) & `routes/proposals.ts` (`GET /`, `/:id`, `/:id/file?workspaceId=`). |
| `D3-05` | Sprint 1 | `feat/d3-outreach-approval-api` | Belum Mulai | `routes/outreach.ts` (optimistic locking FR-04, Hard Lock FR-03, `wa.me/62...`, Resend opsional + fallback). |
| `D3-06` | Sprint 1 | `feat/d3-documents-ui-picker` | Belum Mulai | `<DocumentModePicker />` (target merge sebelum 26 Des untuk Dev 2) + halaman `/documents` & `/documents/:id`. |
| `D3-07` | Sprint 2 | `feat/d3-doc-outreach-agents-approval-ui` | Belum Mulai | `documentAgent.ts`, `outreachAgent.ts`, dan `POST /api/outreach/:id/reject` (`400 MAX_REVISIONS_EXCEEDED`). |
| `D3-08` | Sprint 2 | `feat/d3-doc-outreach-agents-approval-ui` | Belum Mulai | Halaman `/approvals` (*split-screen*, batch bar `motion`, edit, Reject & Regenerate, handle `409`). |
| `D3-09` | Sprint 2 | `feat/d3-doc-outreach-agents-approval-ui` | Belum Mulai | Halaman `/inbox` (tab `SENT`/`REJECTED`, inspektor JSON, `testEmailStatus`, tombol `wa.me`). |
| `D3-10` | Sprint 2 | `chore/d3-vercel-deploy-seed-polish` | Belum Mulai | `apps/web/vercel.json` (SPA rewrite) + deploy frontend ke Vercel. |
| `D3-11` | Sprint 3 | `chore/d3-vercel-deploy-seed-polish` | Belum Mulai | Update `seed.ts` dengan rekaman trace Preset 1 dari Dev 2, uji Hard Lock & `409` & Resend fallback, audit responsif 4 halaman. |

**Aksi Berikutnya (Dev 3):**
1. Buat proyek Supabase, aktifkan 7 tabel + RLS *deny-all* + 2 bucket Storage, dan bagikan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` lewat kanal privat tim.
2. Buat branch `feat/d3-supabase-schema-seed` (`D3-01`) lalu `feat/d3-doc-schemas-ui-templates` (`D3-02`) dari `develop` sebelum 21 Des 21.00 WIB.

---

## 5. Progres Tugas Bersama (QA, Berkas Lomba & Pasca Code Freeze)

| Kelompok | Daftar ID Tugas | Progres | Target Waktu |
| :--- | :--- | :---: | :--- |
| **Kickoff Fase 0** | `S0-01` (isi nama tim, akun/API key, distribusi `.env`) | **Parsial (1/3 nama)** | Segera tuntaskan |
| **QA E2E Lintas Slice** | `INT-01` s.d. `INT-06` (`fix/e2e-integration-qa`) | **0 / 6** | 1 - 2 Jan 2027 |
| **5 Berkas Wajib Preliminary** | `SUB-01` s.d. `SUB-06` (`docs/submission-final-readme`, Proposal, Poster, Video, Smoke Test Silang, Unggah Dashboard) | **0 / 6** | 3 - 6 Jan 2027 (unggah <= 18.00 WIB) |
| **Pasca Code Freeze** | `POST-01` (uptime & kuota), `POST-02` (slide & latihan live demo Final 17 Jan) | **0 / 2** | 7 - 19 Jan 2027 |

---

## 6. Rencana Aksi Prioritas 24 Jam Ke Depan (Target M0B: 21 Des 21.00 WIB)

1. **Malam ini (20 Des):**
   * **Semua (`S0-01`):** Tetapkan nama **Ramadhani Ahmad** dan **Fayiz Akbar** pada slot Dev 2 & Dev 3, serta bagikan kredensial API key/Supabase di kanal privat.
   * **Dev 1:** Push commit sinkronisasi `develop` & pembersihan `.vite/`, lalu mulai `feat/d1-workspace-shell` (`D1-02`).
   * **Dev 2 & Dev 3:** Jalankan `git checkout develop && git pull origin develop && npm install && npm run dev` untuk memastikan environment lokal siap.
2. **Besok (21 Des, target merge ke `develop` <= 21.00 WIB untuk lulus M0B):**
   * **Dev 1:** Merge `feat/d1-workspace-shell` (`D1-02`).
   * **Dev 2:** Merge `feat/d2-rubric-sse-schemas-directory` (`D2-01`, `D2-02`).
   * **Dev 3:** Merge `feat/d3-supabase-schema-seed` (`D3-01`) dan `feat/d3-doc-schemas-ui-templates` (`D3-02`).
