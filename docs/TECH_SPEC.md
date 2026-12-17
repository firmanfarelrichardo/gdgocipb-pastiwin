# Technical Specification: TemuinRekan (v1.0)

Dokumen ini menjadi acuan teknis bagi tim *Frontend*, *Backend*, dan *AI Engineer* dalam membangun **TemuinRekan** untuk kompetisi **Tech League 2026** sebelum batas *code freeze* (**6 Januari 2027 pukul 23.59 WIB**).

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
│   └── TASKS.md
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/               # Zod schemas (Rubric, Lead, Proposal, Outreach, SSE)
│           └── constants.ts           # Default threshold (65), BYOK providers, niche presets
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
    │       └── routes/
    │           ├── workspace.ts       # Auth, 1-Click Judge Login, Settings, Sandbox Checkout, Reset
    │           ├── documents.ts       # Upload PDF/.docx & deteksi {{placeholder}}
    │           ├── agents.ts          # Run (async), Stream (SSE), Replay
    │           ├── leads.ts           # List, Detail, Custom Business Input
    │           ├── proposals.ts       # List, Detail, File download
    │           └── outreach.ts        # List, Edit, Single/Batch Approve (Hard Lock), Reject
    └── web/                           # React + Vite + TS + Tailwind + shadcn/ui (Deploy: Vercel)
        └── src/
            ├── lib/api.ts             # Fetch wrapper + auto-attach X-Workspace-Id
            ├── hooks/                 # useWorkspace, useAgentStream (SSE)
            ├── components/            # AppLayout (Sidebar + TopBar), RubricCard, TracePanel
            └── pages/                 # 14 halaman terdedikasi sesuai PRD v1.0
```

---

## 2. Skema Database Final (PostgreSQL / Supabase DDL)

Jalankan skrip SQL berikut pada **Supabase SQL Editor**. Seluruh tabel operasional dilengkapi `workspace_id` untuk menjamin isolasi sesi saat *smoke test* multi-juri.

```sql
-- 1. Workspaces (Profil Bisnis, Sandbox Billing & BYOK)
CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  user_id UUID,
  business_name TEXT NOT NULL DEFAULT 'Apotek Sehat Lampung',
  business_type TEXT NOT NULL DEFAULT 'Apotek & Kesehatan',
  owner_name TEXT NOT NULL DEFAULT 'Budi Santoso',
  contact_info TEXT NOT NULL DEFAULT '0812-3456-7890 | halo@apoteksehat.id',
  test_email TEXT,
  plan_tier TEXT NOT NULL DEFAULT 'STARTER'
    CHECK (plan_tier IN ('STARTER', 'PRO', 'BUSINESS')),
  sandbox_payment_status TEXT NOT NULL DEFAULT 'TRIAL'
    CHECK (sandbox_payment_status IN ('TRIAL', 'PAID_SANDBOX')),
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

-- 2. Leads (Central CRM — Calon Mitra B2B)
CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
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

-- 3. Proposals / Documents (3 Mode Dokumen Kerja Sama)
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

-- 4. Outreach Queue (Batch Human Approval Gate & Sandbox Inbox)
CREATE TABLE outreach_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  proposal_id UUID NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('WHATSAPP', 'EMAIL')),
  draft_message TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (approval_status IN ('PENDING_APPROVAL', 'APPROVED', 'SENT', 'REJECTED')),
  revision_count INTEGER NOT NULL DEFAULT 0,
  rejection_note TEXT,
  approved_by TEXT,
  sent_at TIMESTAMPTZ,
  sandbox_payload_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Agent Runs (Live Execution Trace & Replay)
CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  goal_prompt TEXT NOT NULL,
  dynamic_rubric_json JSONB,
  score_threshold INTEGER NOT NULL DEFAULT 65,
  doc_mode TEXT NOT NULL CHECK (doc_mode IN ('UPLOADED_PDF', 'FILLED_DOCX', 'AI_PDF')),
  subtasks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tool_trace_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  token_usage_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  estimated_cost_idr NUMERIC(10,2) NOT NULL DEFAULT 0,
  model_source TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (model_source IN ('SYSTEM', 'BYOK')),
  model_used TEXT NOT NULL,
  data_source TEXT NOT NULL DEFAULT 'GOOGLE_PLACES',
  duration_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'RUNNING'
    CHECK (status IN ('RUNNING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Places Cache (Hemat Kuota Google Places API — TTL 24 Jam)
CREATE TABLE places_cache (
  query_hash TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  results_json JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes untuk performa kueri CRM & Approval Gate
CREATE INDEX idx_leads_ws_status ON leads (workspace_id, status);
CREATE INDEX idx_outreach_ws_status ON outreach_queue (workspace_id, approval_status);
CREATE INDEX idx_runs_ws_created ON agent_runs (workspace_id, created_at DESC);
CREATE INDEX idx_places_cache_expires ON places_cache (expires_at);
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
* **Enkripsi AES-256-GCM:** Kunci BYOK dienkripsi menggunakan `BYOK_ENCRYPTION_KEY` (32-byte hex) dengan *random IV* 12-byte; format simpan `iv:authTag:ciphertext` (base64). Endpoint `GET /api/workspace/settings` hanya mengembalikan `byok_key_masked` (contoh: `sk-•••••8a2f`).
* **Urutan Prioritas Router:**
  1. Jika `workspace.byok_enabled === true` → dekripsi kunci → panggil *provider* pilihan pengguna (`deepseek`, `openai`, `gemini`, `anthropic`, atau `openrouter`). Jika gagal (`401`/`402`/`429`), kembalikan error spesifik agar UI menampilkan tombol **Kembali ke System AI**.
  2. Jika mode `SYSTEM` → gunakan `deepseek-reasoner` (Orchestrator/Auditor/Document) atau `deepseek-chat` (Outreach) dengan *timeout* 15 detik. Jika `429`/`5xx`/*timeout*, otomatis *circuit-break* ke `gemini-2.5-flash`.
  3. **Self-Healing Zod:** Setiap output JSON divalidasi dengan Zod; jika gagal, lakukan *auto-retry* maks. 2 kali dengan menyertakan pesan error Zod.

### D. Architectural Hard Lock & Idempotency (FR-03 & FR-04)
* Fungsi pengiriman *Sandbox Webhook* (`dispatchToSandbox`) **tidak pernah** diekspos ke definisi *tool* LLM.
* Endpoint `POST /api/outreach/:id/approve` dan `POST /api/outreach/batch-approve` wajib menjalankan kueri `UPDATE outreach_queue SET approval_status = 'APPROVED' WHERE id = ANY($1) AND workspace_id = $2 AND approval_status = 'PENDING_APPROVAL' RETURNING *`. Hanya baris yang berhasil dikunci yang dilanjutkan ke pengiriman dan diubah ke `SENT`.