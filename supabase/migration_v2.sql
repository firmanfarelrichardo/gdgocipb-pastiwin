-- TemuinRekan Migration v1.1 -> v2.0 (V2-D3-01)
-- Jalankan di Supabase SQL Editor untuk proyek yang sudah memiliki skema v1.1.
-- Bersifat additive & aman (RLS ON deny-all untuk anon/authenticated, izin hanya untuk service_role).

-- 1. Tambah Konteks Bisnis AI & Konfigurasi Persona Chat di workspaces
ALTER TABLE workspaces
  ADD COLUMN IF NOT EXISTS business_context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS chat_persona_config_json JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Perluas status leads untuk Gerbang Manusia #1 (SHORTLISTED & REJECTED_BY_USER)
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_status_check;
ALTER TABLE leads ADD CONSTRAINT leads_status_check
  CHECK (status IN (
    'NEW',
    'QUALIFIED',
    'SHORTLISTED',
    'REJECTED_BY_USER',
    'DISQUALIFIED',
    'DOC_READY',
    'CONTACTED',
    'FAILED'
  ));

-- 3. Tabel Chat Messages (Riwayat Thread WhatsApp Co-Pilot per Mitra/Pelanggan)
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

-- 4. Tabel Memori Persona Chat AI (Continuous Learning Loop dari Koreksi User)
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

-- Indexes v2.0
CREATE INDEX IF NOT EXISTS idx_chat_messages_ws_lead
  ON chat_messages (workspace_id, lead_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_persona_ws_active
  ON chat_persona_examples (workspace_id, is_active, created_at DESC);

-- Keamanan Wajib: RLS ON deny-all untuk anon/authenticated, izin hanya untuk service_role
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_persona_examples ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE chat_messages, chat_persona_examples FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE chat_messages, chat_persona_examples TO service_role;
