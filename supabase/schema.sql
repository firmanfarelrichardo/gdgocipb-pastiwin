-- TemuinRekan Database Schema (v2.0) — D3-01 & V2-D3-01
-- 9 tabel inti + 7 index + RLS deny-all untuk anon/authenticated + izin service_role untuk Express backend.

-- 1. Workspaces (Profil Bisnis, Konteks AI, Persona Chat & BYOK - Akses Penuh Seragam)
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  user_id UUID,
  business_name TEXT NOT NULL DEFAULT 'Apotek Sehat Lampung',
  business_type TEXT NOT NULL DEFAULT 'Apotek & Kesehatan',
  owner_name TEXT NOT NULL DEFAULT 'Budi Santoso',
  contact_info TEXT NOT NULL DEFAULT '0812-3456-7890 | halo@apoteksehat.id',
  test_email TEXT,
  business_context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  chat_persona_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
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
CREATE TABLE IF NOT EXISTS agent_runs (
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

-- 3. Leads (Central CRM - Calon Mitra B2B + Gerbang Manusia #1)
CREATE TABLE IF NOT EXISTS leads (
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
    CHECK (status IN (
      'NEW',
      'QUALIFIED',
      'SHORTLISTED',
      'REJECTED_BY_USER',
      'DISQUALIFIED',
      'DOC_READY',
      'CONTACTED',
      'FAILED'
    )),
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, company_name, city)
);

-- 4. Uploaded Documents (Metadata Upload Mode 1 & Mode 2 Sebelum Eksekusi Agen)
CREATE TABLE IF NOT EXISTS uploaded_documents (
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
CREATE TABLE IF NOT EXISTS proposals (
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
CREATE TABLE IF NOT EXISTS outreach_queue (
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
CREATE TABLE IF NOT EXISTS places_cache (
  query_hash TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  results_json JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Chat Messages (Riwayat Thread AI WhatsApp Reply Co-Pilot)
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  customer_label TEXT NOT NULL,
  customer_whatsapp TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
  message_text TEXT NOT NULL,
  ai_suggested_text TEXT,
  was_edited_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  grounding_sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Chat Persona Examples (Memori Pembelajaran Persona Hasil Looping User)
CREATE TABLE IF NOT EXISTS chat_persona_examples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  customer_message TEXT NOT NULL,
  ai_draft TEXT,
  user_final_reply TEXT NOT NULL,
  learned_style_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7 Indexes untuk performa kueri CRM, Upload, Approval Gate & AI Chat Co-Pilot
CREATE INDEX IF NOT EXISTS idx_leads_ws_status ON leads (workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_outreach_ws_status ON outreach_queue (workspace_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_runs_ws_created ON agent_runs (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_uploaded_docs_ws_created ON uploaded_documents (workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_places_cache_expires ON places_cache (expires_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_ws_lead ON chat_messages (workspace_id, lead_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_persona_ws_active ON chat_persona_examples (workspace_id, is_active, created_at DESC);

-- Keamanan Wajib: Aktifkan RLS tanpa policy publik (default DENY-ALL untuk anon/authenticated).
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE places_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_persona_examples ENABLE ROW LEVEL SECURITY;

-- Pastikan hanya service_role (Express backend) yang memiliki izin akses tabel.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- Storage Buckets (uploaded-templates = Private 5 MB, generated-documents = Public 10 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'uploaded-templates',
    'uploaded-templates',
    FALSE,
    5242880,
    ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  ),
  (
    'generated-documents',
    'generated-documents',
    TRUE,
    10485760,
    ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  )
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
