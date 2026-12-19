# Technical Specification: TemuinRekan (v1.1)

Dokumen ini menjadi acuan teknis bagi tim **3 Fullstack Developer** dalam membangun **TemuinRekan** untuk kompetisi **Tech League 2026** sebelum batas *code freeze* (**6 Januari 2027 pukul 23.59 WIB**). Acuan UI/visual mengikat pada [Design.md](./Design.md) dan pembagian kerja mengikat pada [TASKS.md](./TASKS.md).

---

## 1. Arsitektur Sistem & Struktur Monorepo

Sistem dibangun menggunakan pola *monorepo* (`npm workspaces` / `pnpm`) agar skema validasi **Zod** dan tipe data **TypeScript** dapat dipakai bersama antara React dan Express.

```text
temuinrekan/
├── package.json                       # Workspace root (apps/*, packages/*)
├── README.md                          # 9 bagian wajib Tech League 2026
├── docs/
│   ├── PRD.md
│   ├── TECH_SPEC.md
│   ├── API_CONTRACT.md
│   ├── AGENT_SPEC.md
│   ├── Design.md                      # Single Source of Truth UI (Single Light Theme + motion)
│   └── TASKS.md                       # Pembagian 3 Fullstack Developer (vertical slice)
├── supabase/
│   ├── schema.sql                     # 7 tabel inti + indexes + RLS deny-all
│   └── seed.ts                        # seedWorkspace(workspaceId) idempoten
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/               # Zod schemas (workspace, rubricAudit, docOutreach, sse, agentSchemas re-export)
│           └── constants.ts           # Default threshold (65), max candidates (5), BYOK providers, presets, price ranges
└── apps/
    ├── api/                           # Express + TypeScript (Deploy: Railway / Cloud Run)
    │   └── src/
    │       ├── index.ts               # Server entry, CORS, Helmet, Error Handler
    │       ├── config/                # Env loader & Supabase client
    │       ├── middleware/
    │       │   ├── workspace.ts       # Ekstraksi & validasi X-Workspace-Id / Cookie
    │       │   └── rateLimit.ts       # 10 run/jam/IP + cek DAILY_COST_CAP_IDR
    │       ├── lib/
    │       │   ├── crypto.ts          # AES-256-GCM encrypt/decrypt untuk BYOK API Key
    │       │   ├── llmRouter.ts       # BYOK Override + DeepSeek + Fallback Gemini + Zod retry
    │       │   ├── placesClient.ts    # Google Places API (New) + Supabase cache + Fallback
    │       │   ├── docProcessor.ts    # pdf-parse, docxtemplater+pizzip, @react-pdf/renderer
    │       │   └── sseBroker.ts       # EventEmitter untuk Live Execution Trace
    │       ├── agents/
    │       │   ├── orchestrator.ts    # Mini CEO: plan_subtasks + Dynamic Qualification Rubric
    │       │   ├── auditorAgent.ts    # Agent 1: Evaluasi hibrida (Tier 0 + Evidence LLM)
    │       │   ├── documentAgent.ts   # Agent 2: 3 Mode Dokumen (PDF / .docx / AI Proposal)
    │       │   └── outreachAgent.ts   # Agent 3: Draf WA/Email + Reject & Regenerate
    │       ├── data/
    │       │   └── simulatedDirectory.json # 40 bisnis B2B sintetis (Pabrik Obat Lampung, dll.)
    │       ├── templates/             # ProposalPdfDocument.tsx (@react-pdf/renderer) & contoh .docx/.pdf
    │       └── routes/
    │           ├── workspace.ts       # Auth, 1-Click Judge Login, Summary, Settings/BYOK, Reset
    │           ├── documents.ts       # Upload PDF/.docx & deteksi {{placeholder}}
    │           ├── agents.ts          # Run (async), Stream (SSE), Replay
    │           ├── leads.ts           # List, Detail, Custom Business Input
    │           ├── proposals.ts       # List, Detail, File download
    │           └── outreach.ts        # List, Edit, Single/Batch Approve (Hard Lock), Reject
    └── web/                           # React + Vite + TS + Tailwind + shadcn/ui + motion (Deploy: Vercel)
        ├── vercel.json                # SPA rewrite ke /index.html
        ├── public/templates/          # Contoh .docx & .pdf siap unduh
        └── src/
            ├── lib/api.ts             # Fetch wrapper + auto-attach X-Workspace-Id
            ├── hooks/                 # useWorkspace, useAgentStream (SSE)
            ├── components/            # AppLayout, RubricCard, TracePanel, DocumentModePicker, StatusBadge
            └── pages/                 # 14 halaman terdedikasi sesuai PRD v1.1 & Design.md
```

---

## 2. Skema Database Final (PostgreSQL / Supabase DDL — 7 Tabel + RLS)

Jalankan skrip SQL berikut pada **Supabase SQL Editor** (simpan juga di `supabase/schema.sql`). Urutan pembuatan tabel disusun tanpa *forward reference* sehingga dapat dieksekusi langsung dari atas ke bawah. Seluruh tabel operasional dilengkapi `workspace_id` untuk menjamin isolasi sesi saat *smoke test* multi-juri.

```sql
-- 1. Workspaces (Profil Bisnis & BYOK — Akses Penuh Seragam Tanpa Tier Paket)
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  user_id UUID,
  business_name TEXT NOT NULL DEFAULT 'Apotek Sehat Lampung',
  business_type TEXT NOT NULL DEFAULT 'Apotek & Kesehatan',
  owner_name TEXT NOT NULL DEFAULT 'Budi Santoso',
  contact_info TEXT NOT NULL DEFAULT '0812-3456-7890 | halo@apoteksehat.id',
  test_email TEXT,
  byok_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  byok_provider TEXT
    CHECK (byok_provider IN ('deepseek', 'openai', 'gemini', 'anthropic', 'openrouter')),
  byok_api_key_encrypted TEXT,
  byok_reasoning_model TEXT,
  byok_fast_model TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Agent Runs (Live Execution Trace & Replay)
CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  goal_prompt TEXT NOT NULL,
  dynamic_rubric_json JSONB,
  score_threshold INTEGER NOT NULL DEFAULT 65 CHECK (score_threshold BETWEEN 50 AND 90),
  doc_mode TEXT NOT NULL CHECK (doc_mode IN ('UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF')),
  subtasks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tool_trace_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  token_usage_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  estimated_cost_idr NUMERIC(10,2) NOT NULL DEFAULT 0,
  model_source TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (model_source IN ('SYSTEM', 'BYOK')),
  model_used TEXT NOT NULL,
  data_source TEXT NOT NULL DEFAULT 'GOOGLE_PLACES'
    CHECK (data_source IN ('GOOGLE_PLACES', 'SIMULATED_FALLBACK', 'CUSTOM_INPUT')),
  duration_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'RUNNING'
    CHECK (status IN ('RUNNING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Leads (Central CRM — Calon Mitra B2B)
CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  last_run_id UUID REFERENCES agent_runs(id) ON DELETE SET NULL,
  place_id TEXT,
  company_name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT,
  contact_info_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_place_data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  data_source TEXT NOT NULL DEFAULT 'GOOGLE_PLACES'
    CHECK (data_source IN ('GOOGLE_PLACES', 'SIMULATED_FALLBACK', 'CUSTOM_INPUT')),
  qualification_score INTEGER NOT NULL DEFAULT 0 CHECK (qualification_score BETWEEN 0 AND 100),
  rubric_evaluation_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'NEW'
    CHECK (status IN ('NEW', 'QUALIFIED', 'DISQUALIFIED', 'DOC_READY', 'CONTACTED', 'FAILED')),
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, company_name, city)
);

-- 4. Uploaded Documents (Metadata Upload Mode 1 & Mode 2 Sebelum Eksekusi Agen)
CREATE TABLE uploaded_documents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('UPLOADED_PDF', 'FILLED_DOCX')),
  storage_path TEXT NOT NULL,
  file_url TEXT NOT NULL,
  detected_placeholders_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  extracted_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Proposals / Documents (3 Mode Dokumen Kerja Sama per Mitra)
CREATE TABLE proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  doc_mode TEXT NOT NULL CHECK (doc_mode IN ('UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF')),
  template_variables_json JSONB,
  structured_content_json JSONB,
  file_url TEXT NOT NULL,
  file_mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Outreach Queue (Batch Human Approval Gate & Sandbox Inbox)
CREATE TABLE outreach_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  proposal_id UUID NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('WHATSAPP', 'EMAIL')),
  subject TEXT,
  draft_message TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (approval_status IN ('PENDING_APPROVAL', 'APPROVED', 'SENT', 'REJECTED')),
  revision_count INTEGER NOT NULL DEFAULT 0 CHECK (revision_count BETWEEN 0 AND 2),
  rejection_note TEXT,
  approved_by TEXT,
  sent_at TIMESTAMPTZ,
  sandbox_payload_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Places Cache (Hemat Kuota Google Places API — TTL 24 Jam)
CREATE TABLE places_cache (
  query_hash TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  results_json JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes untuk performa kueri CRM, Upload & Approval Gate
CREATE INDEX idx_leads_ws_status ON leads (workspace_id, status);
CREATE INDEX idx_outreach_ws_status ON outreach_queue (workspace_id, approval_status);
CREATE INDEX idx_runs_ws_created ON agent_runs (workspace_id, created_at DESC);
CREATE INDEX idx_uploaded_docs_ws_created ON uploaded_documents (workspace_id, created_at DESC);
CREATE INDEX idx_places_cache_expires ON places_cache (expires_at);

-- Keamanan Wajib: Aktifkan RLS tanpa policy publik (default DENY-ALL untuk anon/authenticated).
-- Seluruh operasi tabel hanya dilakukan oleh Express backend via SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE places_cache ENABLE ROW LEVEL SECURITY;
```

### Supabase Storage Buckets
Buat 2 *bucket* di Supabase Storage:
1. `uploaded-templates` (private): Menyimpan file `.pdf` atau `.docx` mentah yang diunggah pengguna.
2. `generated-documents` (public-read via signed/public URL): Menyimpan hasil pengisian `.docx` (`FILLED_DOCX`) dan Proposal PDF (`AI_PDF`) untuk tautan unduhan di CRM dan *outreach*.

---

## 3. Spesifikasi Teknis Subsistem Kritis

### A. Sumber Data Hibrida (`placesClient.ts`)
1. Hitung `query_hash = sha256(normalizedQuery)`. Cek `places_cache` di Supabase (`expires_at > now()`). Jika ada, langsung kembalikan hasil *cache*.
2. Jika *cache miss* dan `GOOGLE_PLACES_API_KEY` tersedia, panggil `POST https://places.googleapis.com/v1/places:searchText` dengan header `X-Goog-FieldMask`:
   `places.id,places.displayName,places.formattedAddress,places.businessStatus,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri,places.types,places.reviews`
   (batasi `pageSize: 10`). Simpan ke `places_cache` selama 24 jam.
3. **Fallback Otomatis:** Jika `GOOGLE_PLACES_API_KEY` kosong, melebihi kuota (`429`), atau *timeout* (> 8 detik), otomatis beralih ke `simulatedDirectory.json` (filter berdasarkan kata kunci kategori/kota) dan tandai `data_source = 'SIMULATED_FALLBACK'`.

### B. Pemrosesan 3 Mode Dokumen (`docProcessor.ts`)
* **Mode 1 (`UPLOADED_PDF`):** Simpan file ke `uploaded-templates`, ekstrak teks ringkas via `pdf-parse` (maks. 2.000 karakter pertama) sebagai konteks untuk *Outreach Agent*.
* **Mode 2 (`FILLED_DOCX`):**
  * Saat upload: baca buffer dengan `pizzip`, deteksi seluruh variabel `{{nama_variabel}}` dengan regex, lalu kembalikan daftar variabel ke UI.
  * Saat eksekusi Agent 2: LLM menghasilkan objek JSON pasangan `key -> value` untuk tiap variabel berdasarkan data mitra. `docxtemplater` merender buffer `.docx` baru tanpa merusak kop surat/format asli, lalu unggah ke `generated-documents`.
* **Mode 3 (`AI_PDF`):** LLM menghasilkan konten terstruktur (divalidasi Zod), lalu `@react-pdf/renderer` merender buffer PDF bermerek bisnis (`workspaces.business_name`, `owner_name`, `contact_info`) di memori Node.js tanpa *headless browser*.

### C. Keamanan BYOK (`crypto.ts`) & LLM Router (`llmRouter.ts`)
* **Enkripsi AES-256-GCM:** Kunci BYOK dienkripsi menggunakan `BYOK_ENCRYPTION_KEY` (32-byte hex) dengan *random IV* 12-byte; format simpan `iv:authTag:ciphertext` (base64). Endpoint `GET /api/workspace/settings` hanya mengembalikan `byok_api_key_masked` (contoh: `sk-•••••8a2f`).
* **Urutan Prioritas Router:**
  1. Jika `workspace.byok_enabled === true` -> dekripsi kunci -> panggil *provider* pilihan pengguna (`deepseek`, `openai`, `gemini`, `anthropic`, atau `openrouter`). Jika gagal (`401`/`402`/`429`), kembalikan error spesifik agar UI menampilkan tombol **Kembali ke System AI**.
  2. Jika mode `SYSTEM` -> gunakan `deepseek-reasoner` (Orchestrator/Auditor/Document) atau `deepseek-chat` (Outreach) dengan *timeout* 15 detik. Jika `429`/`5xx`/*timeout*, otomatis *circuit-break* ke `gemini-2.5-flash`.
  3. **Self-Healing Zod:** Setiap output JSON divalidasi dengan Zod; jika gagal, lakukan *auto-retry* maks. 2 kali dengan menyertakan pesan error Zod.

### D. Architectural Hard Lock, Idempotency & Pengiriman Sandbox (FR-03 & FR-04)
* Fungsi pengiriman *Sandbox Webhook* (`dispatchToSandbox`) **tidak pernah** diekspos ke definisi *tool* LLM.
* Endpoint `POST /api/outreach/:id/approve` dan `POST /api/outreach/batch-approve` wajib menjalankan *optimistic locking* dengan `@supabase/supabase-js`:
  ```ts
  const { data: lockedRows } = await supabase
    .from('outreach_queue')
    .update({ approval_status: 'APPROVED', updated_at: new Date().toISOString() })
    .in('id', targetIds)
    .eq('workspace_id', workspaceId)
    .eq('approval_status', 'PENDING_APPROVAL')
    .select();
  ```
  Hanya baris yang dikembalikan oleh `.select()` yang dilanjutkan ke `dispatchToSandbox`, diperbarui ke `SENT` (dan `leads.status = 'CONTACTED'`). Jika tidak ada baris yang terkunci pada single approve, balas `409 ALREADY_PROCESSED`.
* **Normalisasi Pratinjau WhatsApp (`wa.me`):** Hapus karakter non-digit; jika diawali `0`, ubah menjadi `62`. Jika mitra tidak memiliki nomor telepon valid, set `whatsappPreviewUrl: null` agar UI menonaktifkan tombol pratinjau WA dengan tooltip ramah.
* **Email Uji Opsional (`test_email` via Resend):** Jika `sendToTestEmail === true` dan `workspace.test_email` terisi:
  * Apabila `RESEND_API_KEY` tersedia di `.env` server, kirim email melalui Resend API **hanya ke `workspace.test_email`** (dilarang mengirim ke email bisnis hasil Google Places) dan catat `testEmailStatus: 'SENT_VIA_RESEND'`.
  * Apabila `RESEND_API_KEY` kosong atau gagal, jangan gagalkan approval; catat `testEmailStatus: 'SIMULATED_EMAIL_LOGGED'` di `sandbox_payload_json`.

### E. Autentikasi Lintas Domain untuk SSE & Unduh Dokumen
* **SSE (`GET /api/agents/runs/:id/stream`):** Mendukung `?workspaceId=<id>` (selain header `X-Workspace-Id` / cookie) karena `EventSource` native tidak dapat mengirim custom header lintas domain Vercel -> Railway/Cloud Run. Wajib menyertakan header `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, dan `X-Accel-Buffering: no`, plus heartbeat `: ping` tiap 15 detik.
* **Unduh / Preview File (`GET /api/proposals/:id/file`):** Mendukung `?workspaceId=<id>` (memverifikasi kepemilikan lalu *redirect* ke signed/public URL Supabase Storage) agar `<iframe>` PDF preview di browser dan tautan dokumen pada pratinjau `wa.me` dapat dibuka tanpa error `401`.

---

## 4. Batasan Teknis & Larangan Arsitektur (Out of Scope)

Untuk menjaga fokus dan mencegah *scope creep* sebelum *code freeze*:
1. **Dilarang** menambahkan Redis, BullMQ, RabbitMQ, Kafka, WebSocket server, GraphQL, tRPC, ORM eksternal (Prisma/Drizzle), Docker/Kubernetes, atau pemecahan microservices. Gunakan `@supabase/supabase-js`, Express, SSE, dan `Promise.allSettled` (maks. konkurensi 3).
2. **Dilarang** memasang library *scraping* / *headless browser* (Puppeteer, Playwright, Cheerio, Selenium), SDK *messaging* nyata (Baileys, WhatsApp Business API, Twilio), maupun fitur billing/paket/paywall/payment gateway (Midtrans, Xendit, Stripe, atau simulasi *checkout*).
3. **Dilarang** melakukan kueri tabel Supabase langsung dari `apps/web` via PostgREST (seluruh data bisnis melewati Express API; RLS Supabase *deny-all*).
4. **Dilarang** menambah *Dark Mode* atau library animasi selain `motion` (`motion/react`) + CSS transitions sesuai [Design.md](./Design.md).