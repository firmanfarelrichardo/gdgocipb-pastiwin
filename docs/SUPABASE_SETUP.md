# Panduan Setup Supabase: TemuinRekan

Panduan satu berkas ini menjadi acuan langkah demi langkah untuk menyiapkan proyek **Supabase** (PostgreSQL 7 tabel + RLS *deny-all*, Storage 2 bucket, dan Auth akun demo) sesuai [TECH_SPEC.md](./TECH_SPEC.md) (v1.1), [PRD.md](./PRD.md) (v1.1), dan tugas `D3-01` di [TASKS.md](./TASKS.md).

---

## 1. Buat Proyek Supabase Baru

1. Masuk ke [supabase.com/dashboard](https://supabase.com/dashboard) dan klik **New project**.
2. Isi konfigurasi proyek:
   * **Name:** `temuinrekan` (bebas, disarankan tanpa spasi)
   * **Database Password:** buat kata sandi kuat dan simpan di pengelola kata sandi tim
   * **Region:** `Southeast Asia (Singapore)` (latensi terendah untuk pengguna Indonesia, Vercel, dan Railway/Cloud Run)
   * **Plan:** Free tier (cukup untuk pengembangan, *smoke test*, dan Babak Final)
3. Tunggu 1-2 menit hingga status proyek aktif (*Project is ready*).

> **Catatan Masa Aktif Lomba:** Proyek Supabase Free Tier dapat ter-*pause* otomatis bila tidak ada aktivitas selama 7 hari. Setelah backend di-deploy, pasang monitor `/health` (atau akses rutin) agar proyek tetap aktif minimal hingga **19 Januari 2027** (target tim: **30 Januari 2027**).

---

## 2. Jalankan Skema 7 Tabel, 5 Index & RLS *Deny-All*

Buka menu **SQL Editor -> New query**, salin seluruh skrip SQL di bawah ini, lalu klik **Run**. Skrip ini juga disimpan di `supabase/schema.sql` pada branch `feat/d3-supabase-schema-seed` (`D3-01`).

```sql
-- 1. Workspaces (Profil Bisnis & BYOK - Akses Penuh Seragam Tanpa Tier Paket)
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

-- 3. Leads (Central CRM - Calon Mitra B2B)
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

-- 7. Places Cache (Hemat Kuota Google Places API - TTL 24 Jam)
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

**Verifikasi cepat:**
* Buka **Table Editor**: pastikan 7 tabel muncul (`workspaces`, `agent_runs`, `leads`, `uploaded_documents`, `proposals`, `outreach_queue`, `places_cache`).
* Buka **Authentication -> Policies**: pastikan seluruh 7 tabel berstatus **RLS Enabled** dan memiliki **0 policy** (artinya *default deny-all* aktif untuk `anon` dan `authenticated`).

---

## 3. Buat 2 Storage Buckets

Buka menu **Storage -> Buckets -> New bucket**, lalu buat tepat 2 bucket berikut:

| Nama Bucket | Public Bucket | Batas Ukuran | Allowed MIME Types (Opsional) | Kegunaan |
| :--- | :---: | :--- | :--- | :--- |
| `uploaded-templates` | **OFF (Private)** | `5 MB` | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | File `.pdf` (Mode 1) dan template `.docx` (Mode 2) mentah unggahan pengguna di `<workspace_id>/` |
| `generated-documents` | **ON (Public)** | `10 MB` | `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | Hasil auto-fill `.docx` (Mode 2) dan Proposal PDF (Mode 3) agar terbuka langsung di `<iframe>` preview & tautan `wa.me` |

> **Aturan Keamanan Storage:** Jangan menambahkan policy `INSERT`, `UPDATE`, atau `DELETE` publik pada bucket. Seluruh unggahan dan pembuatan *signed URL* dilakukan dari backend Express memakai `SUPABASE_SERVICE_ROLE_KEY`.

---

## 4. Konfigurasi Supabase Auth & Akun Demo Juri

1. Buka **Authentication -> Configuration -> Sign In / Providers -> Email**:
   * Pastikan **Enable Email provider** = **ON**.
   * Atur **Confirm email** = **OFF** agar pengguna/juri yang menguji form `/login` (tab Register) dapat langsung masuk tanpa verifikasi email (sesuai batasan scope [PRD.md Bagian 10](./PRD.md#10-batasan-scope--daftar-larangan-mutlak-out-of-scope--non-goals)).
2. Buat akun demo resmi di **Authentication -> Users -> Add user -> Create new user**:
   * **Email:** `juri.demo@temuinrekan.id`
   * **Password:** `TechLeague2026!`
   * **Auto Confirm User:** **Centang (ON)**
3. Klik **Create user** dan pastikan pengguna muncul dengan status confirmed.

---

## 5. Ambil API Keys & Isi File `.env` Lokal

Buka **Project Settings -> API** (atau **API Keys**), lalu salin nilai ke `.env` masing-masing developer (bagikan lewat kanal privat tim; **dilarang keras commit `.env` ke Git**):

### A. Backend (`apps/api/.env`)
Salin dari `apps/api/.env.example`:

```env
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173

# Dari Supabase -> Project Settings -> API
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role_secret_key>

# AI Engine Default & Fallback
DEEPSEEK_API_KEY=<deepseek_api_key>
GEMINI_API_KEY=<gemini_api_key>

# Opsional (otomatis fallback ke simulatedDirectory.json jika kosong)
GOOGLE_PLACES_API_KEY=

# Wajib 64 karakter hex (32 byte) untuk enkripsi AES-256-GCM BYOK
BYOK_ENCRYPTION_KEY=<hasil_generate_64_char_hex>
DAILY_COST_CAP_IDR=20000

# Opsional email uji test_email via Resend (otomatis fallback ke Sandbox log jika kosong)
RESEND_API_KEY=
RESEND_FROM_EMAIL=TemuinRekan Sandbox <onboarding@resend.dev>
```

Generate `BYOK_ENCRYPTION_KEY` (64 karakter hex) lewat terminal:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### B. Frontend (`apps/web/.env`)
Salin dari `apps/web/.env.example`:

```env
VITE_API_URL=http://localhost:4000
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon_public_key>
```

> **Peringatan Keamanan:** `SUPABASE_SERVICE_ROLE_KEY` hanya boleh berada di `apps/api/.env` dan environment server produksi (Railway/Cloud Run). **Jangan pernah** meletakkannya di `apps/web/.env` atau variabel berawalan `VITE_`.

---

## 6. Uji Verifikasi RLS *Deny-All* & Koneksi

Jalankan uji cepat berikut (PowerShell) untuk membuktikan tabel terkunci terhadap `anon` key (syarat `INT-04` & `D1-10`):

```powershell
# Ganti dengan nilai proyek Supabase Anda
$url = "https://<project-ref>.supabase.co"
$anonKey = "<anon_public_key>"

# Harus mengembalikan [] (kosong) walaupun tabel sudah berisi data
# (Untuk key format baru sb_publishable_..., cukup kirim header apikey)
Invoke-RestMethod -Uri "$url/rest/v1/workspaces?select=*" `
  -Headers @{ apikey = $anonKey }
```

Hasil yang benar:
* Request dengan `anon` key mengembalikan array kosong `[]` (atau blokir RLS), membuktikan frontend tidak bisa membaca tabel langsung via PostgREST.
* Request dari Express backend (`requireSupabaseAdmin()` dengan `SUPABASE_SERVICE_ROLE_KEY`) dapat membaca & menulis tabel dengan isolasi `workspace_id`.

---

## 7. Checklist Selesai Setup Supabase (`D3-01`)

* [ ] Proyek Supabase aktif di region Singapore.
* [ ] 7 tabel + 5 index dibuat via SQL Editor tanpa error.
* [ ] RLS aktif (*deny-all*, 0 policy publik) pada seluruh 7 tabel.
* [ ] 2 Storage bucket dibuat: `uploaded-templates` (private) dan `generated-documents` (public).
* [ ] Akun demo `juri.demo@temuinrekan.id` / `TechLeague2026!` aktif & confirmed; `Confirm email` OFF.
* [ ] Kredensial (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`) dibagikan ke Dev 1, Dev 2, dan Dev 3 melalui kanal privat.
* [ ] Uji PostgREST dengan `anon` key mengembalikan `[]`.
