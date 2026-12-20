# Pembagian Tugas, Fitur & Peta Branch Tim (3 Fullstack Developer)

Dokumen ini menjadi panduan praktis harian bagi **3 anggota tim TemuinRekan** untuk melihat fitur yang menjadi tanggung jawab masing-masing, daftar nama branch Git resmi, rangkuman isi setiap branch, serta urutan merge agar tidak terjadi konflik atau saling tunggu.

* **Acuan teknis lengkap:** [PRD.md](./PRD.md) (v1.1), [TECH_SPEC.md](./TECH_SPEC.md) (v1.1), [API_CONTRACT.md](./API_CONTRACT.md) (v1.1), [AGENT_SPEC.md](./AGENT_SPEC.md) (v1.1), [Design.md](./Design.md) (v1.1), dan [TASKS.md](./TASKS.md) (v1.2).
* **Prinsip produk & scope:** 1 alur fokus dengan **akses penuh yang sama untuk semua pengguna** (tanpa tier paket, paywall, maupun simulasi billing/checkout), **Single Light Theme + `motion`**, dan wajib mematuhi larangan *Out of Scope* di [PRD.md Bagian 10](./PRD.md#10-batasan-scope--daftar-larangan-mutlak-out-of-scope--non-goals).
* **Jendela kerja:** 20 Desember 2026 - 6 Januari 2027 pukul 23.59 WIB (**Code Freeze**; target unggah 5 berkas Preliminary `<= 18.00 WIB` 6 Jan).

---

## 1. Pemetaan Anggota & Pembagian Fitur End-to-End

Kontributor aktif di repositori: **Firman Farel Richardo** (Dev 1), **Ramadhani Ahmad**, dan **Fayiz Akbar**. Isi nama untuk slot Dev 2 / Dev 3 sebelum mulai Fase 0:

| Slot | Nama Anggota | Domain Fitur (Vertical Slice) | Halaman FE (14 Total) | Endpoint API (25 Total) | Komponen Backend, DB & AI | Deploy & Berkas Lomba |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Dev 1** | **Firman Farel Richardo** | **Platform, Akses, BYOK & LLM Engine** | **5 halaman:** `/`, `/login`, `/onboarding`, `/dashboard`, `/settings` + `AppLayout` | **9:** `GET /health` + `workspace.ts` (8 endpoint) | Monorepo, Express/Vite/`motion`/token `Design.md`, middleware `workspace` & `rateLimit`, `crypto.ts` (AES-256-GCM), `llmRouter.ts` (5 provider + circuit breaker Gemini + Zod retry) | Deploy backend (Railway/Cloud Run) + uptime monitor, [README.md](../README.md) & repo publik, Proposal Teknis (arsitektur & keamanan), unggah Dashboard |
| **Dev 2** | `[ISI_NAMA_DEV_2]` | **Discovery, Pipeline Multi-Agen, Trace & CRM** | **5 halaman:** `/command-center`, `/runs`, `/runs/:id`, `/leads`, `/leads/:id` | **7:** `agents.ts` (4) + `leads.ts` (3) | `sseBroker.ts`, `placesClient.ts` (+ cache 24 jam), `simulatedDirectory.json` (40 bisnis), Orchestrator + Auditor + `toolRegistry.ts` + `pipeline.ts` (**4 tool**), komponen `RubricCard`/`TracePanel` | Prompt tuning, benchmark durasi/biaya, rekaman seed trace Preset 1, Proposal Teknis (AI & benchmark), skrip & narasi Video Demo |
| **Dev 3** | `[ISI_NAMA_DEV_3]` | **Database, Dokumen 3 Mode, Outreach & Approval Gate** | **4 halaman:** `/documents`, `/documents/:id`, `/approvals`, `/inbox` + `<DocumentModePicker />` | **9:** `documents.ts` (1) + `proposals.ts` (3) + `outreach.ts` (5) | Setup Supabase, `schema.sql` (7 tabel + **RLS deny-all**, 2 bucket), `seed.ts`, `docProcessor.ts` (3 mode + 2 contoh file), Document + Outreach Agent (**3 tool**), Hard Lock FR-03/FR-04, Resend opsional | Deploy frontend (Vercel + SPA rewrite), Poster Karya (QR live demo), rekam layar & edit Video Demo |

---

## 2. Konvensi Branch & Aturan Git

* **`develop`:** Branch utama tim yang selalu bisa di-build (`npm run typecheck && npm run build`) dan menjadi sumber deploy Vercel + Railway/Cloud Run. **Dilarang push fitur besar langsung ke `develop`.**
* **Format nama branch:** `<tipe>/d<nomor>-<ringkasan-kebab-case>`
  * `chore/` untuk setup monorepo, konfigurasi deploy, atau tooling.
  * `feat/` untuk pengembangan fitur baru.
  * `fix/` untuk bugfix, tuning prompt, dan perbaikan QA.
  * `docs/` untuk dokumentasi & finalisasi submission.
* **Aturan PR & anti-konflik:**
  * 1 branch = 1 scope kecil (target merge 1-2 hari sekali agar tidak menumpuk konflik).
  * Perubahan pada `packages/shared/` atau kontrak di [TASKS.md Bagian 6](./TASKS.md#6-kontrak-interface-antar-slice-dikunci-hari-1) wajib dikonfirmasi oleh 2 anggota lain sebelum merge.
  * **Jangan hapus branch fitur setelah di-merge ke `develop`.** Pertahankan seluruh branch fitur (lokal maupun remote) sebagai staging dan referensi jika diperlukan kembali di masa mendatang. Pastikan opsi hapus otomatis branch di GitHub tetap nonaktif.
  * **Dilarang** meng-commit `.env`, API key, `SUPABASE_SERVICE_ROLE_KEY`, atau folder scratch `.agents/`.

---

## 3. Daftar Branch & Rangkuman Isi per Anggota

### A. Dev 1 (Firman Farel Richardo): Platform, Akses, BYOK & LLM Engine (7 Branch)

| # | Fase | Nama Branch | ID Tugas | Rangkuman Singkat Isi Branch | Prasyarat / Catatan Merge |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Fase 0 (20 Des) | `chore/d1-monorepo-bootstrap` | `D1-01` | Inisialisasi monorepo (`npm workspaces`, `tsconfig.base.json`, `.gitignore`, `LICENSE` MIT, `.env.example` termasuk `RESEND_API_KEY` opsional), Express minimal + `GET /health` + CORS/Helmet/error handler, serta `apps/web` (Vite, React 18, Tailwind, `motion`, token CSS/font `Design.md` Single Light Theme, komponen dasar shadcn/ui, 14 route placeholder). | **PRIORITAS #1.** Merge paling lambat **20 Des 18.00 WIB** agar Dev 2 & Dev 3 langsung bisa `npm run dev`. |
| 2 | Fase 0 (21 Des) | `feat/d1-workspace-shell` | `D1-02` | Skema `workspaceSchemas.ts`, konstanta BYOK & `MAX_CANDIDATES_PER_RUN = 5` di `packages/shared`, client `apps/web/src/lib/api.ts`, hook `useWorkspace.ts` (termasuk `refreshPendingCount`), dan `AppLayout.tsx` (Sidebar 4 grup collapsible + badge `PENDING_APPROVAL`, TopBar frosted glass dengan `workspace_id`, badge `System AI`/`BYOK`, tombol Reset Data Demo). | Setelah `chore/d1-monorepo-bootstrap`. |
| 3 | Sprint 1 (22 Des) | `feat/d1-security-middleware-crypto` | `D1-03` | `middleware/workspace.ts` (dukung header `X-Workspace-Id`, cookie, dan `?workspaceId=` untuk SSE & `/file`), `middleware/rateLimit.ts` (10 run/jam/IP + `DAILY_COST_CAP_IDR` Rp 20.000/hari, bypass untuk BYOK), dan `lib/crypto.ts` (enkripsi AES-256-GCM random IV 12-byte + `maskApiKey`). | Setelah `chore/d1-monorepo-bootstrap`. |
| 4 | Sprint 1 (22-24 Des) | `feat/d1-llm-router` | `D1-04` | Mesin `lib/llmRouter.ts`: `generateStructuredJson`, self-healing Zod retry maks. 2x, 5 provider BYOK (`deepseek`, `openai`, `openrouter`, `gemini`, `anthropic`), timeout 15 detik + Circuit Breaker otomatis ke `gemini-2.5-flash`, `testLlmConnection`, serta kalkulator token & biaya Rupiah. | **Merge bertahap:** v1 (DeepSeek + Zod retry) merge **22 Des** agar tidak memblokir agen Dev 2 & Dev 3; lengkapi 5 provider + Gemini fallback pada **24 Des**. |
| 5 | Sprint 1 (23-25 Des) | `feat/d1-workspace-api-auth-settings` | `D1-05`, `D1-06` | `routes/workspace.ts` (8 endpoint: `judge-login`, `auth/register`, `auth/login`, `GET/PATCH settings`, `settings/test-llm`, `reset`, `summary`) beserta 3 halaman FE terhubung end-to-end: `/login` (1-Click Judge Login + form standar), `/onboarding` (wizard 1 langkah opsional), dan `/settings` (2 tab: Profil Bisnis & `test_email`, serta BYOK + Test Connection). | Butuh `seedWorkspace` dari `feat/d3-supabase-schema-seed` dan `testLlmConnection` dari `feat/d1-llm-router`. |
| 6 | Sprint 2 (26-29 Des) | `feat/d1-dashboard-landing` | `D1-07`, `D1-08` | Halaman `/dashboard` (kartu KPI dari `GET /api/workspace/summary`, indikator sumber AI/kuota harian, 5 run terakhir, shortcut aksi) dan halaman publik `/` Landing Page (*Editorial Calm Precision*, `Source Serif 4`, 2 studi kasus B2B, alur 1 Orchestrator + 3 Agent, CTA 1-Click Judge Login, tanpa kartu paket/statistik palsu). | Setelah `feat/d1-workspace-api-auth-settings`. |
| 7 | Sprint 2-3 (30 Des - 2 Jan) | `chore/d1-backend-deploy-hardening` | `D1-09`, `D1-10` | Deploy `apps/api` ke Railway/Cloud Run, konfigurasi env & CORS produksi, header anti-buffering SSE (`X-Accel-Buffering: no`), uji keamanan (RLS *deny-all*, secret scan, masking BYOK, rate limit), pasang uptime monitor `/health`, serta audit responsif & console error 5 halaman Dev 1. | Setelah seluruh route utama Sprint 2 ter-merge. |

---

### B. Dev 2: Discovery, Pipeline Multi-Agen, Trace & CRM (7 Branch)

| # | Fase | Nama Branch | ID Tugas | Rangkuman Singkat Isi Branch | Prasyarat / Catatan Merge |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Fase 0 (20-21 Des) | `feat/d2-rubric-sse-schemas-directory` | `D2-01`, `D2-02` | `packages/shared` (`rubricAuditSchemas.ts` dengan `DynamicRubricSchema` berbasis `discriminatedUnion` & enum `min_rating`, `sseSchemas.ts` 7 tipe event, 3 demo presets & `DEFAULT_SCORE_THRESHOLD = 65` di `constants.ts`), fixture `apps/web/src/mocks/sampleRun.ts`, dan dataset `simulatedDirectory.json` (40 bisnis sintetis realistis + *distractor*). | Setelah `chore/d1-monorepo-bootstrap` (file data & draft schema bisa ditulis paralel sejak 20 Des pagi). |
| 2 | Sprint 1 (22-23 Des) | `feat/d2-places-sse-broker` | `D2-03` | `lib/placesClient.ts` (normalisasi query + `sha256`, cache Supabase `places_cache` TTL 24 jam, Google Places API New `Text Search` timeout 8 detik, fallback otomatis ke `simulatedDirectory.json`) dan `lib/sseBroker.ts` (EventEmitter per `runId`, buffer event, heartbeat `: ping` 15 detik, cleanup). | Butuh tabel `places_cache` dari `feat/d3-supabase-schema-seed`. |
| 3 | Sprint 1 (23-24 Des) | `feat/d2-orchestrator-auditor-agents` | `D2-04` | `agents/orchestrator.ts` (Mini CEO, prompt statis *prefix-cache*, `plan_subtasks`, penolakan sopan prompt non-B2B) dan `agents/auditorAgent.ts` (evaluasi hibrida: Tier 0 cek deterministik *hard filter* termasuk `min_rating` + LLM *evidence grounding* + clamp & penjumlahan skor deterministik). | Butuh `feat/d1-llm-router` (v1) dan `feat/d2-places-sse-broker`. |
| 4 | Sprint 1 (24-25 Des) | `feat/d2-crm-leads-fullstack` | `D2-05`, `D2-06` | `routes/leads.ts` (`GET /api/leads` filter 6 status/skor/sumber/pencarian, `GET /api/leads/:id`), komponen bersama (`RubricCard`, `StatusBadge`, `ScoreBadge` dinamis mengikuti `score_threshold`, `TracePanel`), serta 2 halaman FE: `/leads` (termasuk ekspor CSV/JSON terbuka untuk semua pengguna) dan `/leads/:id` (rincian rubrik + kutipan `evidence`). | Setelah `feat/d1-workspace-shell` dan `feat/d3-supabase-schema-seed`. |
| 5 | Sprint 2 (26-28 Des) | `feat/d2-agent-pipeline-api` | `D2-07`, `D2-08` | `agents/toolRegistry.ts` (tepat 7 tool, tanpa tool pengiriman pesan FR-03), `agents/pipeline.ts` (`runAgentPipeline` maks. 5 mitra/run, `Promise.allSettled` maks. konkurensi 3, `runCustomLeadPipeline`, edge case 0 hasil / semua gugur / non-B2B), `routes/agents.ts` (`POST /run` + `useDefaultTemplate`, `GET /runs`, `GET /runs/:id/stream?workspaceId=`, `GET /runs/:id/replay`), dan `POST /api/leads/custom`. | Integrasi penuh dengan `runDocumentAgent` & `runOutreachAgent` dari `feat/d3-doc-outreach-agents-approval-ui` (bisa pakai mock dulu sebelum Dev 3 merge). |
| 6 | Sprint 2 (28-31 Des) | `feat/d2-command-center-runs-ui` | `D2-09`, `D2-10` | Hook `useAgentStream.ts` (SSE lintas domain via `?workspaceId=` + replay timer) dan 3 halaman FE: `/command-center` (3 preset, `<DocumentModePicker />`, slider ambang skor, kanal WA/Email, modal Custom Business Input, Live Execution Trace dengan spring `motion`, penanganan edge case), `/runs`, dan `/runs/:id` (Replay Trace tanpa call LLM). | Memasang `<DocumentModePicker />` dari `feat/d3-documents-ui-picker`. |
| 7 | Sprint 3 (1-3 Jan) | `fix/d2-prompt-tuning-benchmark` | `D2-11` | Prompt tuning lintas 3 preset x 3 mode dokumen + Custom Input + fallback Gemini/Simulated Directory, pencatatan benchmark durasi (< 45 detik) & biaya Rupiah untuk Proposal Teknis, perekaman 1 trace Preset 1 bersih untuk seed Replay Trace, dan audit responsif 5 halaman Dev 2. | Setelah `feat/d2-command-center-runs-ui` ter-merge. |

---

### C. Dev 3: Database, Dokumen 3 Mode, Outreach & Approval Gate (7 Branch)

| # | Fase | Nama Branch | ID Tugas | Rangkuman Singkat Isi Branch | Prasyarat / Catatan Merge |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Fase 0 (20-21 Des) | `feat/d3-supabase-schema-seed` | `D3-01` | Setup proyek Supabase, `supabase/schema.sql` (**7 tabel inti** + 5 index + **RLS ON *deny-all*** + 2 bucket Storage `uploaded-templates` & `generated-documents`), pembuatan akun demo `juri.demo@temuinrekan.id` / `TechLeague2026!`, dan `supabase/seed.ts` (`seedWorkspace(workspaceId)` idempoten). | Merge paling lambat **21 Des 21.00 WIB** agar `judge-login`, `reset`, dan `places_cache` langsung memakai DB nyata. |
| 2 | Fase 0 (21 Des) | `feat/d3-doc-schemas-ui-templates` | `D3-02` | `packages/shared` (`docOutreachSchemas.ts`, `agentSchemas.ts` re-export gabungan, rentang harga default Mode 3 di `constants.ts`), komponen UI bersama (`EmptyState`, `LoadingSkeleton`, `ErrorAlert` + tombol **Kembali ke System AI**), serta 2 berkas contoh (`template_kerjasama_apotek.docx` & `profil_apotek_contoh.pdf`). | Setelah `chore/d1-monorepo-bootstrap`. |
| 3 | Sprint 1 (22-24 Des) | `feat/d3-doc-processor-upload-api` | `D3-03`, `D3-04` | `lib/docProcessor.ts` (Mode 1 `pdf-parse`, Mode 2 `docxtemplater` + `pizzip` deteksi `{{placeholder}}` aman XML, Mode 3 `@react-pdf/renderer` `ProposalPdfDocument.tsx`), `routes/documents.ts` (`POST /api/documents/upload` validasi MIME & maks. 5 MB), dan `routes/proposals.ts` (`GET /`, `GET /:id`, `GET /:id/file?workspaceId=` redirect Storage). | Setelah `feat/d3-supabase-schema-seed` dan `feat/d3-doc-schemas-ui-templates`. |
| 4 | Sprint 1 (24-25 Des) | `feat/d3-outreach-approval-api` | `D3-05` | `routes/outreach.ts` (`GET`, `PATCH` termasuk `subject`, `POST /:id/approve`, `POST /batch-approve` dengan *optimistic locking* FR-04 & *Hard Lock* FR-03, `dispatchToSandbox`, normalisasi `wa.me/62...` nullable, serta pengiriman **Resend opsional** ke `workspace.test_email` dengan fallback `SIMULATED_EMAIL_LOGGED`). | Setelah `feat/d1-security-middleware-crypto` dan `feat/d3-supabase-schema-seed`. |
| 5 | Sprint 1 (24-25 Des) | `feat/d3-documents-ui-picker` | `D3-06` | Komponen `<DocumentModePicker />` (pilih 3 mode, opsi template bawaan 1-klik, drag-drop upload, preview `{{placeholder}}`, unduh contoh, modal peringatan `.docx` tanpa placeholder) serta 2 halaman FE: `/documents` dan `/documents/:id` (preview PDF `<iframe>` + detail variabel `.docx` / paket AI). | Merge sebelum **26 Des** agar Dev 2 dapat langsung memasangnya di `/command-center`. |
| 6 | Sprint 2 (26-30 Des) | `feat/d3-doc-outreach-agents-approval-ui` | `D3-07`, `D3-08`, `D3-09` | `agents/documentAgent.ts` (Mode 1 Tier 0 tanpa LLM, Mode 2 `.docx` auto-fill, Mode 3 `AI_PDF`), `agents/outreachAgent.ts` (`stage_outreach_draft` + `revise_outreach_draft` maks. 2x + injeksi tautan dokumen deterministik), lengkapi `POST /api/outreach/:id/reject` (`400 MAX_REVISIONS_EXCEEDED`), serta 2 halaman FE: `/approvals` (*split-screen*, floating batch bar `motion`, edit manual, Reject & Regenerate, handle `409`) dan `/inbox` (tab `SENT`/`REJECTED`, inspektor JSON, `testEmailStatus`, tombol `wa.me`). | Butuh `feat/d1-llm-router` (v1) dan `feat/d3-doc-processor-upload-api`. |
| 7 | Sprint 2-3 (30 Des - 2 Jan) | `chore/d3-vercel-deploy-seed-polish` | `D3-10`, `D3-11` | `apps/web/vercel.json` (SPA rewrite) + deploy frontend Vercel, pembaruan `supabase/seed.ts` memakai rekaman trace Preset 1 nyata dari Dev 2, uji Hard Lock & double-click `409` & Resend fallback, serta audit responsif 4 halaman Dev 3. | Butuh URL backend dari `chore/d1-backend-deploy-hardening` dan rekaman trace dari `fix/d2-prompt-tuning-benchmark`. |

---

### D. Branch Integrasi, QA & Submission Bersama (2 Branch)

| # | Fase | Nama Branch | Penanggung Jawab | ID Tugas | Rangkuman Singkat Isi Branch |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Sprint 3A (1-2 Jan) | `fix/e2e-integration-qa` | Semua (Dev 1, 2, 3) | `INT-01` s.d. `INT-06` | Perbaikan bug lintas slice hasil uji 3 preset x 3 mode dokumen, Custom Business Input, isolasi 3 jendela incognito, uji RLS *deny-all*, double-click `409`, rate limit `429`, BYOK `401`, fallback Places & Resend, serta Replay Trace. |
| 2 | Sprint 3B (3-6 Jan) | `docs/submission-final-readme` | Dev 1 (konfirmasi Semua) | `SUB-01` s.d. `SUB-06` | Mengisi tautan final aplikasi (Vercel), healthcheck API (Railway/Cloud Run), link Video Demo, nama tim/institusi/GitHub pada [README.md](../README.md) (9 bagian wajib), verifikasi berkas `LICENSE` & kebersihan secret, lalu **Code Freeze** (6 Jan 2027, 23.59 WIB). |

---

## 4. Urutan Merge Kritis (Agar Tidak Saling Tunggu)

```text
Gelombang 1 (20 Des, <= 18.00) : chore/d1-monorepo-bootstrap  [WAJIB PERTAMA]
Gelombang 2 (21 Des, <= 21.00) : feat/d1-workspace-shell
                                 feat/d2-rubric-sse-schemas-directory
                                 feat/d3-supabase-schema-seed
                                 feat/d3-doc-schemas-ui-templates
Gelombang 3 (22-24 Des)        : feat/d1-security-middleware-crypto
                                 feat/d1-llm-router (v1 tgl 22, full tgl 24)
                                 feat/d2-places-sse-broker
                                 feat/d3-doc-processor-upload-api
Gelombang 4 (24-25 Des -> M1)  : feat/d1-workspace-api-auth-settings
                                 feat/d2-orchestrator-auditor-agents
                                 feat/d2-crm-leads-fullstack
                                 feat/d3-outreach-approval-api
                                 feat/d3-documents-ui-picker
Gelombang 5 (26-31 Des -> M2)  : feat/d1-dashboard-landing
                                 feat/d3-doc-outreach-agents-approval-ui
                                 feat/d2-agent-pipeline-api
                                 feat/d2-command-center-runs-ui
                                 chore/d1-backend-deploy-hardening
                                 chore/d3-vercel-deploy-seed-polish
Gelombang 6 (1-6 Jan -> M3/M4) : fix/d2-prompt-tuning-benchmark
                                 fix/e2e-integration-qa
                                 docs/submission-final-readme  [FINAL SEBELUM CODE FREEZE]
```

---

## 5. Cheat Sheet Git Harian Tim

```bash
# 1. Mulai branch baru selalu dari develop terbaru
git checkout develop
git pull origin develop
git checkout -b feat/d2-places-sse-broker

# 2. Sinkronkan branch kerja dengan update terbaru di develop
git fetch origin
git rebase origin/develop   # atau: git merge origin/develop

# 3. Push dan buka Pull Request ke develop
git push -u origin feat/d2-places-sse-broker

# 4. Setelah PR di-merge, sinkronkan develop lokal tanpa menghapus branch fitur
git checkout develop
git pull origin develop
```
