# Pembagian Tugas Tim (3 Fullstack Developer): TemuinRekan (v1.2)

Dokumen ini membagi seluruh pekerjaan **TemuinRekan** (Tech League 2026, Cabang Software Development, GDGoC IPB University) untuk **3 Fullstack Developer** menggunakan pendekatan **vertical slice (fitur end-to-end)**. Setiap developer memegang satu domain penuh (skema/DB, backend API, komponen AI/dokumen, hingga halaman React) agar beban kerja merata, tidak saling menunggu antar-lapisan, dan konflik merge minimal.

Acuan sumber (seluruhnya sudah disinkronkan & *scope-locked*): [PRD.md](./PRD.md) (v1.1), [TECH_SPEC.md](./TECH_SPEC.md) (v1.1), [API_CONTRACT.md](./API_CONTRACT.md) (v1.1), [AGENT_SPEC.md](./AGENT_SPEC.md) (v1.1), [Design.md](./Design.md) (v1.1), dan [README.md](../README.md).

---

## 1. Ringkasan Kondisi Repo & Tenggat

* **Status repositori saat ini (19 Desember 2026 malam):** Berisi 7 berkas dokumentasi matang (`README.md` dan 6 file di `docs/`). Belum ada kode sumber, `package.json`, `.gitignore`, `.env.example`, maupun `LICENSE`.
* **Arsitektur inti:** Monorepo (`packages/shared`, `apps/api`, `apps/web`) dengan 1 Mini CEO Orchestrator + 3 Core Specialist Agent di atas Central CRM (Supabase PostgreSQL 7 tabel + RLS *deny-all*, Auth, Storage), Google Places API (New) + fallback 40 bisnis sintetis, 3 mode dokumen (`UPLOADED_PDF`, `FILLED_DOCX`, `AI_PDF`), BYOK terenkripsi AES-256-GCM, email uji opsional via Resend, UI **Single Light Theme + `motion`**, serta **Batch Human Approval Gate** (*Architectural Hard Lock*).
* **Tenggat kritis:**
  * **Preliminary & Code Freeze:** **6 Januari 2027 pukul 23.59 WIB** (**18 hari kalender** efektif mulai **20 Des 2026**; perhatikan jeda Natal 25 Des & Tahun Baru 1 Jan).
  * **Target unggah tim (aman):** 6 Januari 2027 pukul 18.00 WIB (buffer 6 jam sebelum Dashboard Peserta terkunci otomatis).
  * **Tahap Final:** 17 Januari 2027.
  * **Masa aktif aplikasi:** Minimal hingga 19 Januari 2027 pukul 23.59 WIB (target tim: 30 Januari 2027).

---

## 2. Pembagian Vertical Slice & Matriks Keseimbangan Beban

> **Catatan tentang `TECH_SPEC.md`:** `TECH_SPEC.md` menyebut 3 peran generik (*Frontend*, *Backend*, *AI*). Karena seluruh anggota tim adalah *fullstack developer*, pembagian di bawah mengganti pola horizontal tersebut menjadi **3 vertical slice** sesuai modul fitur di [PRD.md](./PRD.md) tanpa mengubah arsitektur maupun daftar file target.

### Matriks Perbandingan Beban (Estimasi Seimbang)

| Dimensi | Dev 1: Platform, Akses, BYOK & LLM | Dev 2: Discovery, Pipeline, Trace & CRM | Dev 3: DB, Dokumen & Approval Gate |
| :--- | :--- | :--- | :--- |
| **Nama Anggota** | **Firman Farel Richardo** | `[ISI_NAMA_DEV_2]` | `[ISI_NAMA_DEV_3]` |
| **Modul PRD** | Publik & Akses, Dashboard, Konfigurasi SaaS | Operasional Inti, CRM & Mitra | Dokumen B2B, Persetujuan & Kirim |
| **Halaman Frontend** | **5 halaman:** `/`, `/login`, `/onboarding`, `/dashboard`, `/settings` | **5 halaman:** `/command-center`, `/runs`, `/runs/:id`, `/leads`, `/leads/:id` | **4 halaman:** `/documents`, `/documents/:id`, `/approvals`, `/inbox` |
| **Shell / Komponen Bersama** | Setup shadcn/ui, `api.ts`, `useWorkspace`, `AppLayout` (Sidebar + TopBar) | `useAgentStream`, `RubricCard`, `StatusBadge`, `ScoreBadge`, `TracePanel` | `DocumentModePicker` (untuk `/command-center`), `EmptyState`, `LoadingSkeleton`, `ErrorAlert` |
| **Endpoint API** | `GET /health` + `workspace.ts` (8 endpoint) = **9 endpoint** | `agents.ts` (4) + `leads.ts` (3) = **7 endpoint** | `documents.ts` (1) + `proposals.ts` (3) + `outreach.ts` (5) = **9 endpoint** |
| **Core Lib, DB & Infra** | Monorepo root, Express/Vite/`motion`/token `Design.md`, `workspace` & `rateLimit` middleware, `crypto.ts`, `llmRouter.ts` | `sseBroker.ts`, `placesClient.ts`, `simulatedDirectory.json` (40 bisnis), fixture JSON | Setup Supabase, `schema.sql` (7 tabel + RLS *deny-all*, 2 bucket), `seed.ts`, `docProcessor.ts` (3 mode) + 2 file contoh, Resend opsional |
| **AI Agent & Tools** | Mesin `llmRouter` (5 provider, BYOK, circuit breaker Gemini, Zod retry 2x, cost calc) | Orchestrator + Auditor + `toolRegistry.ts` + `pipeline.ts` (**4 tool**) | Document Agent + Outreach Agent (**3 tool**) + Hard Lock FR-03/FR-04 |
| **Deployment** | Backend (Railway / Cloud Run) + uptime monitor | Prompt tuning, benchmark & rekaman seed trace | Frontend (Vercel + SPA rewrite) |
| **Berkas Lomba** | `README.md`, repo publik, Proposal Teknis (arsitektur & keamanan), submit | Proposal Teknis (AI & benchmark), skrip & narasi Video Demo | Poster Karya (QR), rekam layar & edit Video Demo |
| **Bobot Estimasi** | **~31 poin** | **~31 poin** | **~32 poin** |

*(Skala bobot: `S=1`, `M=2`, `L=3`, `XL=4`.)*

### Kepemilikan File Eksklusif (Anti-Konflik)

| Developer | File / Folder Eksklusif |
| :--- | :--- |
| **Dev 1** | `package.json` (root), `tsconfig.base.json`, `.gitignore`, `LICENSE`, `apps/api/.env.example`, `apps/web/.env.example`, `apps/api/src/index.ts`, `apps/api/src/config/`, `apps/api/src/middleware/`, `apps/api/src/lib/crypto.ts`, `apps/api/src/lib/llmRouter.ts`, `apps/api/src/routes/workspace.ts`, `packages/shared/src/schemas/workspaceSchemas.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/hooks/useWorkspace.ts`, `apps/web/src/components/AppLayout.tsx`, `apps/web/src/pages/{Landing,Login,Onboarding,Dashboard,Settings}Page.tsx` |
| **Dev 2** | `apps/api/src/lib/sseBroker.ts`, `apps/api/src/lib/placesClient.ts`, `apps/api/src/data/simulatedDirectory.json`, `apps/api/src/agents/{orchestrator,auditorAgent,toolRegistry,pipeline}.ts`, `apps/api/src/routes/{agents,leads}.ts`, `packages/shared/src/schemas/{rubricAuditSchemas,sseSchemas}.ts`, `apps/web/src/mocks/`, `apps/web/src/hooks/useAgentStream.ts`, `apps/web/src/components/{RubricCard,StatusBadge,ScoreBadge,TracePanel}.tsx`, `apps/web/src/pages/{CommandCenter,RunsHistory,RunDetail,LeadsDirectory,LeadDetail}Page.tsx` |
| **Dev 3** | `supabase/{schema.sql,seed.ts}`, `apps/api/src/lib/docProcessor.ts`, `apps/api/src/templates/` (React-PDF & contoh `.docx`/`.pdf`), `apps/api/src/agents/{documentAgent,outreachAgent}.ts`, `apps/api/src/routes/{documents,proposals,outreach}.ts`, `packages/shared/src/schemas/docOutreachSchemas.ts`, `apps/web/public/templates/`, `apps/web/vercel.json`, `apps/web/src/components/{DocumentModePicker,EmptyState,LoadingSkeleton,ErrorAlert}.tsx`, `apps/web/src/pages/{DocumentsLibrary,DocumentPreview,Approvals,Inbox}Page.tsx` |

* **File bersama (koordinasi via PR singkat):** `packages/shared/src/index.ts`, `packages/shared/src/schemas/agentSchemas.ts` (cukup *re-export* dari `rubricAuditSchemas.ts` dan `docOutreachSchemas.ts`), `packages/shared/src/constants.ts`, `apps/api/package.json`, `apps/web/package.json`, `README.md`, dan `docs/*`.
* **Aturan Rebalancing (28 Des 2026 malam):** Karena ketiganya *fullstack*, siapa pun yang menyelesaikan slice Sprint 2 lebih cepat langsung membantu mengambil tiket yang belum dimulai (misalnya `/`, `/onboarding`, `/runs`, atau `/documents`).

---

## 3. Kontrak Terkunci & Larangan Scope (Sudah Final di Docs v1.1)

Seluruh keputusan di bawah **sudah dikunci dan disinkronkan** di [PRD.md](./PRD.md), [TECH_SPEC.md](./TECH_SPEC.md), [API_CONTRACT.md](./API_CONTRACT.md), [AGENT_SPEC.md](./AGENT_SPEC.md), dan [Design.md](./Design.md). Tim dapat langsung eksekusi tanpa perdebatan ulang:

1. **Akses Penuh Seragam (Tanpa Tier Paket / Billing):** Tidak ada pembagian paket (`STARTER`/`PRO`/`BUSINESS`), paywall, maupun simulasi *checkout*. Seluruh pengguna dan juri mendapat akses penuh yang sama ke 3 mode dokumen, BYOK, ekspor **CSV/JSON** di `/leads`, dan batas kandidat seragam **maks. 5 mitra/run**.
2. **Pengiriman `test_email` (Resend Opsional):** Jika `RESEND_API_KEY` diisi di `apps/api/.env` dan `sendToTestEmail: true`, kirim email nyata hanya ke `workspace.test_email`. Jika kosong/gagal, fallback otomatis ke log Sandbox (`SIMULATED_EMAIL_LOGGED`) tanpa menggagalkan approval.
3. **Autentikasi Lintas Domain (SSE & Unduh File):** `GET /api/agents/runs/:id/stream` dan `GET /api/proposals/:id/file` menerima `?workspaceId=<id>` selain header `X-Workspace-Id`, dan `/file` mengalihkan ke signed/public URL Supabase Storage agar `EventSource`, `<iframe>` PDF, dan link `wa.me` selalu terbuka lintas domain.
4. **Tema & Animasi UI:** Dikunci pada **Single Light Theme** sesuai [Design.md](./Design.md) (`#F5F9F4` & `#2E7D5B`, **DILARANG** Dark Mode toggle) menggunakan library resmi **`motion` (`motion/react`)** + CSS transitions + `prefers-reduced-motion`.
5. **Database 7 Tabel + Keamanan RLS:** Mencakup `uploaded_documents`, `outreach_queue.subject`, `leads.last_run_id`, `CHECK (revision_count BETWEEN 0 AND 2)`, dan **RLS ON *deny-all*** untuk role `anon`/`authenticated` (akses tabel hanya via Express + `SUPABASE_SERVICE_ROLE_KEY`).
6. **Penamaan & Skema Baku:** Tool pencarian = `search_business_directory`; `DynamicRubricSchema` memakai `z.discriminatedUnion('is_valid_b2b_request', [...])` dengan `hard_filters` (`business_status`, `has_contact`, `city_match`, `min_rating`); masked BYOK = `byok_api_key_masked`; error `401 UNAUTHORIZED` terpisah dari `401 BYOK_INVALID_KEY`; batas revisi = `400 MAX_REVISIONS_EXCEEDED`.
7. **Larangan Keras *Out of Scope* (Wajib Patuh, lihat [PRD.md Bagian 10](./PRD.md#10-batasan-scope--daftar-larangan-mutlak-out-of-scope--non-goals)):**
   * **DILARANG** WhatsApp Business API/Baileys/Twilio, *cold email blast* ke bisnis Google Places, sistem paket/tier/paywall/simulasi checkout/Midtrans/Xendit/Stripe, Puppeteer/Playwright/*scraping*, Dark Mode, halaman di luar 14 route, RBAC/OAuth/Kanban/WYSIWYG editor/i18n, serta Redis/BullMQ/Kafka/WebSocket/GraphQL/Prisma/Docker/microservices.
   * **DILARANG** menambah tool pengiriman ke `toolRegistry.ts` (FR-03), commit `.env`/secret/folder `.agents/` ke repo publik, atau mengubah kode produksi setelah **6 Jan 2027 23.59 WIB**.

---

## 4. Roadmap & Milestone (20 Des 2026 - 6 Jan 2027)

```text
20-21 Des (H1-H2)  : Fase 0    - Kickoff singkat, bootstrap repo (20 Des sore!), Supabase 7 tabel + RLS, shared schemas
22-25 Des (H3-H6)  : Sprint 1  - Core lib/API + slice pertama (7 halaman E2E: login, onboarding, settings, leads, docs;
                                 ritme fleksibel 25 Des Natal)
26-31 Des (H7-H12) : Sprint 2  - Pipeline AI + slice kedua (7 halaman E2E: command-center, runs, approvals, inbox, dashboard, /)
                                 + deploy staging (cek rebalancing 28 Des malam; M2 Feature Freeze 31 Des 18.00 WIB)
1-2 Jan (H13-H14)  : Sprint 3A - QA E2E lintas slice, multi-juri test, prompt tuning, bugfix (1 Jan ritme ringan)
3-5 Jan (H15-H17)  : Sprint 3B - Final deploy, README/LICENSE, Proposal Teknis, Poster, Video Demo, smoke test silang
6 Jan (H18)        : Deadline  - Hotfix blocker saja, unggah 5 berkas <= 18.00 WIB, Code Freeze 23.59 WIB
7-19 Jan           : Pasca-CF  - Monitoring uptime & kuota, persiapan slide & live demo Final (17 Jan)
```

| Milestone | Tanggal & Jam | Kriteria Lulus (Exit Criteria) |
| :--- | :--- | :--- |
| **M0A: Repo Jalan** | 20 Des 2026, 18.00 WIB | `D1-01` ter-merge ke `develop` (monorepo + Express + Vite/shadcn/`motion`/token `Design.md`); Dev 2 & Dev 3 langsung bisa `npm run dev`. |
| **M0B: Fondasi Siap** | 21 Des 2026, 21.00 WIB | Supabase aktif (7 tabel + RLS *deny-all*, 2 bucket, akun demo, `seedWorkspace`), `packages/shared` + fixture JSON + `AppLayout` shell ter-merge. |
| **M1: 7 Halaman E2E** | 25 Des 2026, 21.00 WIB | 7 halaman jalan E2E dengan data nyata/seed (`/login`, `/onboarding`, `/settings`, `/leads`, `/leads/:id`, `/documents`, `/documents/:id`); `llmRouter`, `placesClient`, `docProcessor`, `orchestrator`, dan `auditorAgent` lulus tes mandiri. |
| **M2: Feature Freeze** | 31 Des 2026, 18.00 WIB | Seluruh **14 halaman** & **3 preset demo** berjalan E2E (`prompt` -> Rubrik -> Dokumen -> Batch Approval -> Sandbox Inbox) dalam **< 45 detik** (pipeline AI); staging Vercel + Railway/Cloud Run online. |
| **M3: Submission Ready** | 5 Jan 2027, 22.00 WIB | Semua edge case, RLS, & FR-01 s.d. FR-05 lulus; uji 3 sesi juri bersamaan aman; 0 console error; `README.md` 9 bagian lengkap; Proposal Teknis, Poster Karya, dan Video Demo siap unggah. |
| **M4: Code Freeze** | 6 Jan 2027, 23.59 WIB | Repo GitHub publik, 5 berkas terunggah di Dashboard Peserta (target `<= 18.00 WIB`), tidak ada perubahan kode lagi di branch produksi. |

---

## 5. Daftar Tugas Detail per Developer

> **Aturan Kualitas UI Bersama (wajib untuk Dev 1, Dev 2, Dev 3):** Patuhi [Design.md](./Design.md) (*Single Light Theme* `#F5F9F4` & `#2E7D5B`, font `Source Serif 4` / `Inter` / `JetBrains Mono`, shadcn/ui, `lucide-react`, `motion`). Setiap halaman wajib responsif (`375px`, `768px`, `1280px`, `1440px`), bebas horizontal overflow, memasang `min-w-0` pada anak flex/grid, membungkus tabel dalam `overflow-x-auto`, menyediakan **loading / empty / error state**, mendukung navigasi keyboard (`Tab`/`Escape` pada modal), dan bebas *console error*.

> **Prioritas:** `P0` = wajib untuk demo inti & kriteria lomba, `P1` = penting untuk kelengkapan 14 halaman SaaS & guardrail.

### A. Tugas Bersama Fase 0 (20 Des 2026 pagi)

* [ ] **S0-01** *(Semua, P0)*: Kickoff 20 menit untuk mengisi `[ISI_NAMA_DEV_2]` dan `[ISI_NAMA_DEV_3]` (Dev 1 sudah ditetapkan ke Firman Farel Richardo), menyiapkan akun/API key bersama (Supabase, DeepSeek, Gemini, Google Places API (New), Resend opsional, Vercel, Railway/Cloud Run), dan membagikan nilai `.env` lewat kanal privat tim.

---

### B. Dev 1 (Firman Farel Richardo): Platform, Akses, BYOK & LLM Engine (Fullstack)

#### Fase 0 (20-21 Des)
* [x] **D1-01** *(P0, target: 20 Des 18.00 WIB)*: Bootstrap monorepo (`package.json` root `npm workspaces`, `tsconfig.base.json`, `.gitignore`, `LICENSE` MIT, skrip `dev`/`build`/`typecheck`, `.env.example` untuk `apps/api` termasuk `RESEND_API_KEY` opsional dan `apps/web`), Express minimal (`index.ts`, `config/env.ts` Zod, `config/supabase.ts`, CORS, `helmet`, error handler terstandar, `GET /health`), dan `apps/web` (React 18 + Vite + TS + Tailwind + React Router + **`motion`** + token CSS/font/`prefers-reduced-motion` dari [Design.md](./Design.md) di `index.css` + install komponen dasar shadcn/ui: `button`, `card`, `input`, `textarea`, `label`, `select`, `tabs`, `badge`, `dialog`, `checkbox`, `slider`, `table`, `skeleton`, `sonner`, `dropdown-menu`, `separator`, `sheet` + 14 route placeholder).
  * *DoD:* `npm run dev` menjalankan `apps/api` (`4000`) dan `apps/web` (`5173`); tema terang `#F5F9F4` + `#2E7D5B` aktif; `GET /health` mengembalikan `200 OK`; langsung merge ke `develop` agar Dev 2 & Dev 3 tidak menunggu.
* [x] **D1-02** *(P0, target: 21 Des)*: Buat `packages/shared/src/schemas/workspaceSchemas.ts`, daftar 5 provider BYOK, `MAX_CANDIDATES_PER_RUN = 5`, & model rekomendasi di `packages/shared/src/constants.ts`, `apps/web/src/lib/api.ts` (fetch wrapper otomatis menyisipkan `X-Workspace-Id` & parser error terstandar), `apps/web/src/hooks/useWorkspace.ts` (state sesi, profil, BYOK, `pendingApprovalCount`, `refreshPendingCount`, `logout`, `resetDemo`), serta `apps/web/src/components/AppLayout.tsx` (Sidebar 4 grup collapsible di mobile + badge `PENDING_APPROVAL`, TopBar frosted glass persisten dengan `workspace_id`, badge `System AI`/`BYOK`, dan tombol **Reset Data Demo** 1 klik).
  * *DoD:* Layout dasar mengikuti [Design.md](./Design.md) rapi di desktop & mobile; error `401 UNAUTHORIZED`, `401 BYOK_INVALID_KEY`, dan `429 RATE_LIMIT_EXCEEDED` ter-parse dengan benar.

#### Sprint 1 (22-25 Des)
* [x] **D1-03** *(P0)*: Buat `apps/api/src/middleware/workspace.ts` (ekstrak `X-Workspace-Id` / cookie / query param `?workspaceId=` untuk SSE & `/proposals/:id/file`, validasi ke tabel `workspaces`, balas `401 UNAUTHORIZED`), `apps/api/src/middleware/rateLimit.ts` (10 run/jam/IP + cek `DAILY_COST_CAP_IDR` Rp 20.000/hari untuk sesi `SYSTEM`, lewati untuk `BYOK`, balas `429 RATE_LIMIT_EXCEEDED`), dan `apps/api/src/lib/crypto.ts` (AES-256-GCM random IV 12-byte, format `iv:authTag:ciphertext` base64, helper `maskApiKey`).
  * *DoD:* Request ke-11/jam mengembalikan `429`; `decrypt(encrypt(x)) === x`; key asli tidak pernah muncul di log/response.
* [x] **D1-04** *(P0, v1 siap 22 Des!)*: Bangun `apps/api/src/lib/llmRouter.ts`:
  * **Tahap cepat (22 Des):** Ekspor `generateStructuredJson` dengan `deepseek-chat` / `deepseek-reasoner` + pembersihan code fence + **self-healing Zod retry maks. 2x** agar Dev 2 & Dev 3 langsung bisa menguji agen mereka.
  * **Tahap lengkap (24 Des):** Tambah adapter 5 provider (`deepseek`, `openai`, `openrouter`, `gemini`, `anthropic`), override BYOK (error terklasifikasi `BYOK_INVALID_KEY`), timeout 15 detik + **Circuit Breaker Tier 3** otomatis ke `gemini-2.5-flash` pada `429`/`5xx`/timeout, `testLlmConnection({ provider, apiKey, model })`, serta kalkulator `token_usage_json` & `estimated_cost_idr`.
  * *DoD:* Lulus skrip uji untuk DeepSeek, simulasi fallback Gemini, Zod retry, dan minimal 1 provider BYOK.
* [x] **D1-05** *(P0, dep: D3-01 untuk `seedWorkspace`)*: Implementasikan `apps/api/src/routes/workspace.ts` (8 endpoint): `POST /judge-login`, `POST /auth/login`, `POST /auth/register`, `GET /settings`, `PATCH /settings` (enkripsi BYOK, kembalikan `byok_api_key_masked`), `POST /settings/test-llm`, `POST /reset`, dan `GET /summary`.
  * *DoD:* Dua sesi `judge-login` menghasilkan `workspace_id` terpisah dan tidak bisa saling membaca data (FR-05).
* [x] **D1-06** *(P0)*: Bangun 3 halaman FE terhubung langsung ke `routes/workspace.ts`:
  * **Halaman 2 (`/login`):** `LoginPage.tsx` (tab Login & Register, kotak kredensial demo `juri.demo@temuinrekan.id` / `TechLeague2026!`, tombol utama **Masuk sebagai Juri (1-Click)**).
  * **Halaman 3 (`/onboarding`):** `OnboardingPage.tsx` (wizard 1 langkah opsional: nama bisnis, bidang usaha, pemilik, kontak + tombol "Lewati").
  * **Halaman 14 (`/settings`):** `SettingsPage.tsx` (2 tab: Profil Bisnis & `test_email`; API Key & Custom Model BYOK dengan masked key, **Test Connection**, dan tombol **Kembali ke System AI**).
  * *DoD:* Alur login -> ubah profil -> test BYOK -> reset data demo berjalan tanpa error.

#### Sprint 2 (26-31 Des)
* [x] **D1-07** *(P0)*: Bangun **Halaman 4 (`/dashboard`)** `DashboardPage.tsx` (kartu KPI dari `GET /api/workspace/summary`: total mitra, lolos kualifikasi, dokumen siap kirim, `PENDING_APPROVAL`, `CONTACTED`; indikator sumber AI `System AI`/`BYOK` & kuota harian; 5 eksekusi terakhir; shortcut ke `/command-center` & `/approvals`).
* [x] **D1-08** *(P1)*: Bangun **Halaman 1 (`/`)** `LandingPage.tsx` (gaya *Editorial Calm Precision* dari [Design.md](./Design.md) dengan `Source Serif 4`, ambient botanical glow, proposisi nilai **TemuinRekan**, 2 contoh kasus B2B nyata Apotek -> Pabrik Obat & Developer -> UMKM, diagram alur 1 Orchestrator + 3 Agent, highlight Batch Approval Gate & 3 Mode Dokumen, CTA **Masuk sebagai Juri (1-Click)** & link `/login`). *Jangan cantumkan seksi harga paket, statistik palsu, atau testimoni fiktif.*
* [ ] **D1-09** *(P0)*: Deploy `apps/api` ke **Railway / Google Cloud Run**, pasang seluruh env var (termasuk `RESEND_API_KEY` opsional), atur CORS produksi (domain Vercel + `localhost:5173`), dan pastikan SSE mengalir real-time (`X-Accel-Buffering: no`, `Cache-Control: no-cache`).

#### Sprint 3 (1 - 6 Jan)
* [ ] **D1-10** *(P0)*: Hardening keamanan (scan repo dari secret, verifikasi RLS Supabase *deny-all* dengan uji anon key, cek masking BYOK, uji rate limit & `DAILY_COST_CAP_IDR`), pasang uptime monitor gratis (UptimeRobot) pada `/health`, serta audit responsif & console error pada 5 halaman milik Dev 1 + `AppLayout`.

---

### C. Dev 2: Discovery, Pipeline, Trace & CRM (Fullstack)

#### Fase 0 (20-21 Des)
* [ ] **D2-01** *(P0, dep: D1-01)*: Buat `packages/shared/src/schemas/rubricAuditSchemas.ts` (`DynamicRubricSchema` berbasis `z.discriminatedUnion('is_valid_b2b_request', [...])` dengan `hard_filters` enum `business_status|has_contact|city_match|min_rating` dan refine total bobot tepat 100, serta `PartnerAuditSchema`), `packages/shared/src/schemas/sseSchemas.ts` (7 tipe event resmi: `RUBRIC_CREATED`, `TOOL_CALL`, `LEAD_AUDITED`, `DOC_READY`, `DRAFT_STAGED`, `COMPLETE`, `ERROR`), 3 demo presets + `DEFAULT_SCORE_THRESHOLD = 65` di `constants.ts`, serta fixture JSON `apps/web/src/mocks/sampleRun.ts`.
  * *DoD:* Semua fixture (termasuk kasus `is_valid_b2b_request: false`) lolos validasi Zod; `tsc --noEmit` bersih.
* [ ] **D2-02** *(P0)*: Susun `apps/api/src/data/simulatedDirectory.json` berisi **40 bisnis B2B sintetis realistis** (format setara Google Places API New, lengkap dengan `reviews` untuk kutipan `evidence`):
  * ~12 bisnis farmasi/PBF Lampung (campuran pabrik/PBF aktif berkualitas + *distractor*: apotek eceran, `CLOSED_TEMPORARILY`, rating < 4.0, tanpa kontak).
  * ~10 supplier kopi / bahan baku F&B (Preset 2).
  * ~8 distributor kemasan / logistik B2B.
  * ~10 klinik & UMKM (Preset 3, sebagian tanpa `websiteUri` atau ulasan butuh digitalisasi).
  * *DoD:* Tiap preset mengembalikan minimal 5 kandidat relevan.

#### Sprint 1 (22-25 Des)
* [ ] **D2-03** *(P0, dep: D3-01)*: Buat `apps/api/src/lib/placesClient.ts` (normalisasi query + `sha256`, cek/tulis `places_cache` TTL 24 jam, `POST https://places.googleapis.com/v1/places:searchText` dengan `X-Goog-FieldMask` sesuai `TECH_SPEC.md`, `pageSize: 10`, timeout 8 detik, fallback otomatis ke `simulatedDirectory.json` dengan label `data_source`) dan `apps/api/src/lib/sseBroker.ts` (EventEmitter per `runId`, buffer event, heartbeat `: ping` tiap 15 detik, cleanup saat selesai/putus).
  * *DoD:* Query kedua berturut-turut hit cache; jika `GOOGLE_PLACES_API_KEY` kosong, otomatis `SIMULATED_FALLBACK`.
* [ ] **D2-04** *(P0, dep: D1-04 v1)*: Buat `apps/api/src/agents/orchestrator.ts` (system prompt statis *prefix-cache optimized* sesuai `AGENT_SPEC.md` v1.1, tool `plan_subtasks`, validasi `is_valid_b2b_request`, ekstraksi `search_query` & `target_city`, `DynamicRubricSchema` 100 poin) dan `apps/api/src/agents/auditorAgent.ts` (evaluasi hibrida: Tier 0 cek deterministik `hard_filters` termasuk `min_rating` & numerik + LLM penilaian semantik dengan `evidence` wajib + penjumlahan skor deterministik dengan clamp `0..max_weight` dan `0` jika gagal hard filter).
  * *DoD:* Prompt non-B2B ditolak sopan tanpa retry error; skor tidak pernah melebihi bobot maksimum; tiap kriteria menyertakan bukti kutipan nyata (FR-02).
* [ ] **D2-05** *(P0)*: Implementasikan `apps/api/src/routes/leads.ts` (`GET /api/leads` dengan filter 6 status, `minScore`, `maxScore`, `dataSource`, `search` + relasi `latestProposal`; `GET /api/leads/:id` lengkap dengan `proposals` & `outreach_queue`, semua difilter `workspace_id`).
* [ ] **D2-06** *(P0)*: Buat komponen bersama `apps/web/src/components/{RubricCard,StatusBadge,ScoreBadge,TracePanel}.tsx` (mengikuti palet semantik [Design.md](./Design.md); warna `ScoreBadge` dinamis terhadap `score_threshold`) serta 2 halaman FE:
  * **Halaman 8 (`/leads`):** `LeadsDirectoryPage.tsx` (tabel responsif + filter 6 status, rentang skor, sumber data, pencarian nama/kota, serta tombol **Ekspor CSV/JSON** yang terbuka untuk semua pengguna).
  * **Halaman 9 (`/leads/:id`):** `LeadDetailPage.tsx` (info Google Places, rincian skor per butir Rubrik Dinamis lengkap dengan **kutipan `evidence`**, tautan dokumen & draf outreach).
  * *DoD:* Kedua halaman tampil penuh dengan data seed dan bebas overflow di mobile.

#### Sprint 2 (26-31 Des)
* [ ] **D2-07** *(P0, dep: D3-07 untuk integrasi penuh)*: Buat `apps/api/src/agents/toolRegistry.ts` (daftarkan tepat **7 tool** dari `AGENT_SPEC.md`, **tanpa** tool pengiriman pesan per FR-03) dan `apps/api/src/agents/pipeline.ts`:
  * `runAgentPipeline(params, emit)`: Orchestrator -> `search_business_directory` (ambil maks. 5 kandidat/run, seragam untuk semua pengguna) -> proses paralel dengan `Promise.allSettled` maks. konkurensi 3 (Auditor -> jika `>= threshold`, panggil `runDocumentAgent` & `runOutreachAgent` milik Dev 3) -> upsert `leads` (isi `last_run_id`) -> simpan `tool_trace_json`, `token_usage_json`, `estimated_cost_idr`, `duration_ms`, dan `status` (`COMPLETED` | `PARTIAL_SUCCESS` | `FAILED`) ke `agent_runs`.
  * `runCustomLeadPipeline(params, emit)`: jalankan 1 bisnis kustom melalui Orchestrator + Agent 1-3 (`data_source = 'CUSTOM_INPUT'`, `is_custom = true`).
  * Tangani 3 edge case: 0 bisnis ditemukan, semua bisnis `< threshold`, dan prompt non-B2B.
  * *DoD:* 1 batch 5 mitra selesai **< 45 detik**; kegagalan 1 mitra menandai mitra itu `FAILED` tanpa menghentikan 4 lainnya (`PARTIAL_SUCCESS`).
* [ ] **D2-08** *(P0)*: Implementasikan `apps/api/src/routes/agents.ts` (`POST /run` async `202` dengan dukungan `uploadedDocId` atau `useDefaultTemplate: true`, `GET /runs`, `GET /runs/:id/stream` SSE mendukung `?workspaceId=` + header anti-buffering, `GET /runs/:id/replay`) dan tambahkan `POST /api/leads/custom` (`202`, mendukung opsional `channel`/`scoreThreshold`/`uploadedDocId`) di `routes/leads.ts`.
* [ ] **D2-09** *(P0, pakai `<DocumentModePicker />` dari D3-06)*: Buat `apps/web/src/hooks/useAgentStream.ts` (koneksi SSE memakai `?workspaceId=` + replay timer untuk `/runs/:id`) dan **Halaman 5 (`/command-center`)** `CommandCenterPage.tsx` (input prompt bebas, 3 tombol **1-Click Demo Preset**, `<DocumentModePicker />` dengan opsi template bawaan, slider ambang skor `50-90` default `65`, pilih kanal `WHATSAPP`/`EMAIL`, modal **Custom Business Input**, panel **Live Execution Trace** menampilkan Rubrik Dinamis real-time dengan spring `motion`, panggil `refreshPendingCount()` saat `COMPLETE`, serta tampilan ramah untuk 0 bisnis / semua gugur / non-B2B / `PARTIAL_SUCCESS` / `429`).
* [ ] **D2-10** *(P1)*: Bangun 2 halaman riwayat & replay:
  * **Halaman 6 (`/runs`):** `RunsHistoryPage.tsx` (daftar eksekusi: status, sumber data, `SYSTEM`/`BYOK`, model, durasi, biaya Rupiah).
  * **Halaman 7 (`/runs/:id`):** `RunDetailPage.tsx` (kartu/JSON Dynamic Qualification Rubric, *task decomposition*, timeline argumen & hasil *tool call*, tombol **Replay Trace** memutar ulang tanpa memanggil LLM).

#### Sprint 3 (1 - 6 Jan)
* [ ] **D2-11** *(P0)*: Prompt tuning & pengujian regresi (3 preset × 3 mode dokumen + Custom Input + fallback Gemini + fallback `simulatedDirectory.json`), catat benchmark durasi & biaya Rupiah untuk Proposal Teknis, serahkan 1 rekaman `agent_runs` Preset 1 bersih ke Dev 3 (`D3-11`), serta audit responsif & console error pada 5 halaman milik Dev 2.

---

### D. Dev 3: DB Setup, Dokumen, Outreach & Approval Gate (Fullstack)

#### Fase 0 (20-21 Des)
* [ ] **D3-01** *(P0, target: 21 Des)*: Setup proyek Supabase, simpan dan jalankan `supabase/schema.sql` (**7 tabel inti** dari [TECH_SPEC.md](./TECH_SPEC.md) v1.1: `workspaces`, `agent_runs`, `leads` dengan `last_run_id`, `uploaded_documents`, `proposals`, `outreach_queue` dengan `subject` & `CHECK revision_count`, `places_cache`, 5 index, **RLS ON *deny-all*** pada seluruh 7 tabel, serta 2 bucket Storage: `uploaded-templates` private & `generated-documents` public-read), buat akun demo `juri.demo@temuinrekan.id` / `TechLeague2026!` di Supabase Auth, dan tulis `supabase/seed.ts` (`seedWorkspace(workspaceId)` membuat 3 lead contoh + proposal + outreach + 1 `agent_runs` selesai secara idempoten).
  * *DoD:* Seluruh 7 tabel, constraint, RLS *deny-all*, dan bucket aktif; `seedWorkspace` dapat dipanggil berulang tanpa error duplikasi.
* [ ] **D3-02** *(P0, dep: D1-01)*: Buat `packages/shared/src/schemas/docOutreachSchemas.ts` (`FilledDocxVariablesSchema`, `AiProposalContentSchema`, `OutreachDraftSchema`, plus DTO upload/outreach), `packages/shared/src/schemas/agentSchemas.ts` (re-export gabungan `rubricAuditSchemas` + `docOutreachSchemas`), rentang harga default Mode 3 di `constants.ts`; buat komponen UI bersama `apps/web/src/components/{EmptyState,LoadingSkeleton,ErrorAlert}.tsx` (mengikuti [Design.md](./Design.md), termasuk tombol 1 klik **Kembali ke System AI** saat BYOK error); serta siapkan 2 file contoh siap pakai (`template_kerjasama_apotek.docx` berisi `{{nama_mitra}}`, `{{alamat_mitra}}`, `{{alasan_kecocokan}}`, `{{tanggal}}`, `{{nama_pengirim}}` dan `profil_apotek_contoh.pdf`) di `apps/web/public/templates/` dan `apps/api/src/templates/`.

#### Sprint 1 (22-25 Des)
* [ ] **D3-03** *(P0)*: Bangun `apps/api/src/lib/docProcessor.ts` untuk 3 mode dokumen:
  * **Mode 1 (`UPLOADED_PDF`):** `pdf-parse` ekstrak teks maks. 2.000 karakter pertama (Tier 0, 0 LLM call).
  * **Mode 2 (`FILLED_DOCX`):** deteksi `{{nama_variabel}}` dengan aman terhadap pemecahan XML run Word (gunakan modul inspect `docxtemplater` / regex pasca-normalisasi `pizzip`), lalu render `.docx` baru via `docxtemplater` + `pizzip` (`delimiters: { start: '{{', end: '}}' }`) tanpa merusak kop surat.
  * **Mode 3 (`AI_PDF`):** buat `apps/api/src/templates/ProposalPdfDocument.tsx` dengan `@react-pdf/renderer` (header merek bisnis pengirim, profil mitra, celah audit, solusi, tabel 3 paket Basic/Pro/Enterprise dengan highlight `recommended_tier`, footer kontak).
  * *DoD:* File hasil `.docx` dan `.pdf` dapat dibuka normal di Word/Google Docs/browser tanpa error.
* [ ] **D3-04** *(P0)*: Implementasikan `apps/api/src/routes/documents.ts` (`POST /api/documents/upload` memakai `multer` memory storage, validasi MIME `.pdf`/`.docx` & maks. 5 MB, unggah ke `uploaded-templates/<workspace_id>/`, ekstrak placeholder/teks via `docProcessor`, simpan ke `uploaded_documents`) dan `apps/api/src/routes/proposals.ts` (`GET /api/proposals`, `GET /api/proposals/:id`, `GET /api/proposals/:id/file` yang menerima `?workspaceId=` atau header lalu *redirect* ke signed/public URL Supabase Storage).
  * *DoD:* File > 5 MB atau format salah ditolak `400 VALIDATION_ERROR`; `GET /api/proposals/:id/file?workspaceId=...` dapat dibuka langsung di `<iframe>` & tab baru.
* [ ] **D3-05** *(P0)*: Implementasikan `apps/api/src/routes/outreach.ts`: `GET /api/outreach` (filter `?status=PENDING_APPROVAL` atau `SENT,REJECTED`), `PATCH /api/outreach/:id` (edit `draft_message` & `subject`, hanya saat `PENDING_APPROVAL`), `POST /api/outreach/:id/approve`, dan `POST /api/outreach/batch-approve` dengan **optimistic locking** (FR-04), update `leads.status = 'CONTACTED'`, fungsi internal `dispatchToSandbox` (tidak diekspos ke LLM, FR-03), normalisasi nomor `whatsappPreviewUrl` (`https://wa.me/62...`, `null` jika tanpa telepon), serta pengiriman **Resend opsional** ke `workspace.test_email` (`SENT_VIA_RESEND` / fallback `SIMULATED_EMAIL_LOGGED` / `SKIPPED`).
  * *DoD:* Klik ganda paralel hanya memproses 1 kali; request kedua balas `409 ALREADY_PROCESSED` (atau `skippedCount` di batch); email tidak pernah dikirim ke bisnis Google Places.
* [ ] **D3-06** *(P0)*: Bangun `apps/web/src/components/DocumentModePicker.tsx` (pilih 3 mode, opsi "Gunakan template bawaan" untuk 1-click Preset 1, drag-and-drop upload, tampilkan daftar `{{placeholder}}`, tombol unduh template `.docx`/`.pdf` contoh, modal peringatan jika `.docx` tanpa placeholder dengan opsi pindah ke Mode 1 atau unduh contoh) serta 2 halaman FE:
  * **Halaman 10 (`/documents`):** `DocumentsLibraryPage.tsx` (galeri/tabel dokumen + filter `doc_mode` + tombol lihat/unduh).
  * **Halaman 11 (`/documents/:id`):** `DocumentPreviewPage.tsx` (pratinjau PDF `<iframe>` memakai `?workspaceId=` / public URL atau info `.docx`, tabel `template_variables_json` Mode 2 atau ringkasan gap/solusi/3 paket `structured_content_json` Mode 3, tombol unduh).
  * *DoD:* Upload `.docx` contoh menampilkan 5 placeholder; `<DocumentModePicker />` siap dipasang Dev 2 di `/command-center`.

#### Sprint 2 (26-31 Des)
* [ ] **D3-07** *(P0, dep: D1-04)*: Buat `apps/api/src/agents/documentAgent.ts` (tool `prepare_cooperation_doc` 3 mode: Mode 1 Tier 0 tanpa LLM, Mode 2 `.docx` auto-fill, Mode 3 `AI_PDF` dengan rentang harga default + unggah hasil ke bucket `generated-documents` + insert `proposals`) dan `apps/api/src/agents/outreachAgent.ts` (tool `stage_outreach_draft` & `revise_outreach_draft`; WA maks. 80 kata `subject: null`, Email maks. 160 kata + `subject`; injeksi tautan resmi public/signed Storage URL atau `/api/proposals/:id/file?workspaceId=...` secara deterministik; status wajib `PENDING_APPROVAL`), lalu lengkapi `POST /api/outreach/:id/reject` (`rejectionNote` wajib, jika `regenerate: true` panggil `reviseOutreachDraft`, balas `400 MAX_REVISIONS_EXCEEDED` saat `revision_count >= 2`).
  * *DoD:* Tidak ada placeholder `{{...}}` tersisa pada hasil Mode 2; revisi ke-3 dibalas `400 MAX_REVISIONS_EXCEEDED`.
* [ ] **D3-08** *(P0)*: Bangun **Halaman 12 (`/approvals`)** `ApprovalsPage.tsx` (*Batch Human Approval Gate*):
  * Layout *split-screen* sesuai [Design.md](./Design.md) (kiri: antrean `PENDING_APPROVAL` dengan checkbox pilih banyak + "Pilih Semua"; kanan: panel tinjau & edit sticky).
  * Bar aksi atas (*floating batch bar* dengan transisi `motion`): **Approve & Kirim Terpilih (N)**, toggle `Kirim salinan ke test_email`, dialog konfirmasi sebelum kirim batch.
  * Panel kanan: preview ringkas dokumen/proposal + link unduh, editor manual pesan (dan `subject` untuk Email) + **Simpan Perubahan**, **Approve & Kirim** (single), modal **Reject & Regenerate** (`rejectionNote` wajib, checkbox revisi AI, indikator `revision_count / 2`, nonaktifkan regenerate saat sudah `2/2`).
  * Tangani `409 ALREADY_PROCESSED` dengan notifikasi ramah + refresh; panggil `refreshPendingCount()` setelah aksi.
* [ ] **D3-09** *(P0)*: Bangun **Halaman 13 (`/inbox`)** `InboxPage.tsx` (*Sandbox Inbox & Delivery Logs*: tab `SENT` & `REJECTED`, inspektor JSON `sandbox_payload_json` collapsible, status `testEmailStatus`, tombol **Pratinjau di WhatsApp (`wa.me`)** yang dinonaktifkan dengan tooltip bila nomor telepon tidak tersedia).
* [ ] **D3-10** *(P0, dep: D1-09)*: Deploy `apps/web` ke **Vercel** (tambahkan `apps/web/vercel.json` rewrite SPA ke `/index.html` agar refresh pada `/runs/:id` atau `/leads/:id` tidak 404), pasang `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

#### Sprint 3 (1 - 6 Jan)
* [ ] **D3-11** *(P0, dep: D2-11)*: Perbarui `supabase/seed.ts` dengan rekaman `agent_runs` Preset 1 nyata dari Dev 2 + contoh PDF/DOCX agar **Replay Trace** langsung memukau saat juri masuk; verifikasi Hard Lock FR-03, double-click `409`, dan Resend fallback; audit responsif & console error pada 4 halaman milik Dev 3.

---

### E. QA E2E, Berkas Lomba & Pasca Code Freeze (Sprint 3: 1 - 6 Jan)

#### Pengujian End-to-End (1 - 2 Jan)
* [ ] **INT-01** *(Semua, P0)*: Uji skenario penuh **Preset 1 (Apotek -> Pabrik Obat Lampung)** + **Mode 2 (`.docx` Auto-Fill)** dari `/` -> 1-Click Judge Login -> `/command-center` -> `/leads/:id` -> `/documents/:id` -> `/approvals` (edit + batch approve) -> `/inbox`.
* [ ] **INT-02** *(Semua, P0)*: Uji skenario penuh **Preset 3 (Developer -> Klinik/UMKM)** + **Mode 3 (AI Proposal PDF)** + **Reject & Regenerate** (cek revisi 1, revisi 2, dan `400 MAX_REVISIONS_EXCEEDED`).
* [ ] **INT-03** *(Semua, P0)*: Uji **Preset 2 (Kafe -> Supplier Kopi)** + **Mode 1 (Upload PDF, 0 LLM call)** + **Custom Business Input** (1 bisnis fiktif baru).
* [ ] **INT-04** *(Dev 1 + Dev 3, P0)*: Uji **isolasi multi-juri** (3 jendela incognito bersamaan, klik 1-Click Judge Login, tekan Reset Data Demo di 1 jendela, pastikan 2 lainnya aman) dan uji **RLS Supabase *deny-all*** via `VITE_SUPABASE_ANON_KEY`.
* [ ] **INT-05** *(Dev 1 + Dev 2, P0)*: Uji guardrail & edge case: double-click approve (`409`), rate limit (`429`), BYOK invalid key (`401` + fallback System AI), Google Places fallback ke `simulatedDirectory.json`, `.docx` tanpa placeholder, 0 bisnis ditemukan, semua bisnis `< threshold`, dan prompt non-B2B.
* [ ] **INT-06** *(Semua, P1)*: Uji **Ekspor CSV/JSON CRM** di `/leads`, **BYOK Test Connection** + 1 run BYOK (`model_source = 'BYOK'`), Resend/fallback `test_email`, dan **Replay Trace** dari `/runs/:id` (0 call LLM).

#### 5 Berkas Wajib Preliminary (3 - 6 Jan)
* [ ] **SUB-01** *(Dev 1, P0)*: Perbarui [README.md](../README.md) (isi semua placeholder URL/tim/repo, pastikan 9 bagian wajib lengkap dan `LICENSE` MIT ada), lalu ubah repositori GitHub menjadi **publik**.
* [ ] **SUB-02** *(Dev 1 + Dev 2, P0)*: Susun **Proposal Teknis** (Dev 1: arsitektur sistem, skema DB, keamanan AES-256-GCM & Hard Lock, deployment; Dev 2: arsitektur multi-agen, Dynamic Qualification Rubric, 7 tool calling, benchmark durasi/biaya & uji edge case).
* [ ] **SUB-03** *(Dev 3, P0)*: Desain **Poster Karya** (masalah, solusi 1 Orchestrator + 3 Agent, tangkapan layar asli aplikasi, serta **QR Code** menuju live demo).
* [ ] **SUB-04** *(Dev 2 + Dev 3, P0)*: Produksi **Video Demonstrasi end-to-end** (Dev 2: skrip, skenario & narasi teknis; Dev 3: rekam layar live app, editing, audio/subtitle). Tampilkan: 1-Click Judge Login, Preset 1 (`.docx`), Preset 3 (AI PDF), Live SSE Trace & Rubrik Dinamis, Reject & Regenerate, Batch Approval -> Sandbox Inbox, serta singkat konfigurasi BYOK.
* [ ] **SUB-05** *(Semua, P0, 5 Jan)*: *Full smoke test* **silang** di URL produksi (Dev 1 uji slice Dev 2, Dev 2 uji slice Dev 3, Dev 3 uji slice Dev 1) lewat incognito desktop & HP.
* [ ] **SUB-06** *(Dev 1 + konfirmasi Semua, P0, 6 Jan)*: Unggah 5 berkas (Link Aplikasi, Link Repo Publik, Proposal Teknis, Poster Karya, Video Demonstrasi) ke Dashboard Peserta **maksimal pukul 18.00 WIB**, lalu cek ulang semua tautan dari mode incognito.

#### Pasca Code Freeze (7 - 19 Jan 2027)
* [ ] **POST-01** *(Dev 1 + monitor bersama, P0)*: Pantau uptime Vercel, Railway/Cloud Run, pastikan proyek Supabase tidak ter-pause serta kuota API aman minimal hingga 19 Jan 2027 (target 30 Jan 2027). **Jangan ubah kode produksi setelah code freeze.**
* [ ] **POST-02** *(Semua, P1)*: Siapkan slide & latihan *live demo* Babak Final (17 Jan 2027), termasuk cadangan **Replay Trace** jika jaringan lokasi bermasalah.

---

## 6. Kontrak Interface Antar-Slice (Dikunci Hari 1)

Hanya ada 4 titik sambungan kode antar-developer. Selama signature di bawah dijaga, ketiga developer bisa bekerja penuh secara paralel:

```ts
// 1. Dev 1 -> Dev 2 & Dev 3 (apps/api/src/lib/llmRouter.ts)
export async function generateStructuredJson<T>(input: {
  workspace: WorkspaceRecord;
  tier: 'REASONING' | 'FAST';
  systemPrompt: string; // Statis untuk prefix caching
  userPrompt: string;
  schema: z.ZodType<T>;
}): Promise<{
  data: T;
  modelSource: 'SYSTEM' | 'BYOK';
  modelUsed: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostIdr: number;
}>;

// 2. Dev 3 -> Dev 1 (supabase/seed.ts)
export async function seedWorkspace(workspaceId: string): Promise<{
  seededLeads: number;
  sampleRunId: string;
}>;

// 3. Dev 3 -> Dev 2 (apps/api/src/agents/documentAgent.ts & outreachAgent.ts)
export async function runDocumentAgent(
  params: {
    workspace: WorkspaceRecord;
    lead: LeadRecord;
    audit: PartnerAudit;
    goalPrompt: string;
    docMode: 'UPLOADED_PDF' | 'FILLED_DOCX' | 'AI_PDF';
    uploadedDocId?: string;
  },
  emit: (event: SseAgentEvent) => void
): Promise<{ proposal: ProposalRecord; usage: TokenUsage }>;

export async function runOutreachAgent(
  params: {
    workspace: WorkspaceRecord;
    lead: LeadRecord;
    audit: PartnerAudit;
    proposal: ProposalRecord;
    channel: 'WHATSAPP' | 'EMAIL';
    docSummaryText?: string | null;
  },
  emit: (event: SseAgentEvent) => void
): Promise<{ outreach: OutreachRecord; usage: TokenUsage }>;

// 4. Dev 3 -> Dev 2 (apps/web/src/components/DocumentModePicker.tsx)
export interface DocumentModeValue {
  docMode: 'UPLOADED_PDF' | 'FILLED_DOCX' | 'AI_PDF';
  uploadedDocId?: string;
  useDefaultTemplate?: boolean;
  fileName?: string;
  detectedPlaceholders?: string[];
}
```

* **Frontend hook bersama (`Dev 1`):** `useWorkspace()` mengekspor `refreshPendingCount()` agar `Dev 2` (saat SSE `COMPLETE`) dan `Dev 3` (saat approve/reject) langsung memperbarui angka badge pada sidebar.

---

## 7. Aturan Git, Konsistensi UI & Ritme Kerja

1. **Branching:** `develop` adalah branch utama tim dan harus selalu bisa di-build. Gunakan branch fitur `feat/d1-...`, `feat/d2-...`, `feat/d3-...`, `fix/...`, atau `docs/...`.
2. **Merge harian:** Merge PR kecil ke `develop` minimal 1x sehari agar konflik tidak menumpuk. Perubahan pada `packages/shared` atau kontrak di Bagian 6 wajib dikonfirmasi 2 rekan lain.
3. **Format Commit:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`).
4. **Konsistensi UI 3 Fullstack:** Patuhi [Design.md](./Design.md) (*Single Light Theme* tanpa *Dark Mode*). Jangan membuat style tombol/tabel/modal dari nol. Selalu pakai komponen shadcn/ui dari `apps/web/src/components/ui/`, `motion` untuk animasi, serta komponen bersama (`StatusBadge`, `ScoreBadge`, `EmptyState`, `LoadingSkeleton`, `ErrorAlert`).
5. **Keamanan & Scope Lock:** Dilarang keras meng-commit `.env`, API key, `SUPABASE_SERVICE_ROLE_KEY`, atau folder scratch `.agents/`. Dilarang menambah fitur/library di luar [PRD.md Bagian 10](./PRD.md#10-batasan-scope--daftar-larangan-mutlak-out-of-scope--non-goals).
6. **Sync harian (10-15 menit, malam hari):** Cukup 3 poin: (1) selesai hari ini, (2) fokus besok, (3) blocker atau perubahan kontrak yang dibutuhkan.
