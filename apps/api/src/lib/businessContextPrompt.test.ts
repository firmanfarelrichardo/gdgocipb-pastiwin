import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DEMO_BUSINESS_CONTEXT,
  DEFAULT_DEMO_CHAT_PERSONA_CONFIG,
  detectPhoneType,
} from '@temuinrekan/shared';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import {
  buildBusinessContextBlock,
  normalizeBusinessContext,
  normalizeChatPersonaConfig,
} from './businessContextPrompt.js';

const BASE_WORKSPACE: WorkspaceRecord = {
  id: 'ws_ctx_unit',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890',
  test_email: 'owner@apoteksehat.id',
  business_context_json: DEFAULT_DEMO_BUSINESS_CONTEXT,
  chat_persona_config_json: DEFAULT_DEMO_CHAT_PERSONA_CONFIG,
  byok_enabled: false,
  byok_provider: null,
  byok_api_key_encrypted: null,
  byok_reasoning_model: null,
  byok_fast_model: null,
  is_demo: true,
};

test('detectPhoneType classifies Indonesian mobile WA, office landline, and missing numbers accurately', () => {
  assert.equal(detectPhoneType('0812-3456-7890'), 'MOBILE_WA');
  assert.equal(detectPhoneType('+62 813-9900-1122'), 'MOBILE_WA');
  assert.equal(detectPhoneType('6285277889900'), 'MOBILE_WA');
  assert.equal(detectPhoneType('0721-555123'), 'LANDLINE');
  assert.equal(detectPhoneType('(021) 5290-1122'), 'LANDLINE');
  assert.equal(detectPhoneType('031-7341234'), 'LANDLINE');
  assert.equal(detectPhoneType(null), 'MISSING');
  assert.equal(detectPhoneType(''), 'MISSING');
  assert.equal(detectPhoneType('1234'), 'MISSING');
});

test('buildBusinessContextBlock formats full business context, knowledge facts, and search feedback memories', () => {
  const withFeedback: WorkspaceRecord = {
    ...BASE_WORKSPACE,
    business_context_json: {
      ...DEFAULT_DEMO_BUSINESS_CONTEXT,
      search_feedback_memories: [
        {
          id: 'fb-1',
          company_name: 'Apotek Eceran Maju Jaya',
          rating: 2,
          note: 'Jangan rekomendasikan apotek eceran kecil, fokus hanya distributor PBF resmi.',
          created_at: '2026-12-26T10:00:00.000Z',
        },
      ],
    },
  };
  const block = buildBusinessContextBlock(withFeedback);
  assert.match(block, /=== KONTEKS PERUSAHAAN PENGIRIM ===/);
  assert.match(block, /Apotek Sehat Lampung/);
  assert.match(block, /Pencari Pemasok/);
  assert.match(block, /Bandar Lampung/);
  assert.match(block, /Fakta & Kebijakan Resmi Perusahaan/);
  assert.match(block, /1\.\s+Jam operasional apotek/);
  assert.match(block, /2\.\s+Legalitas lengkap: SIA/);
  assert.match(block, /Memori Feedback Pengguna/);
  assert.match(block, /\[Nilai 2\/10\] Apotek Eceran Maju Jaya/);
});

test('normalizeBusinessContext and normalizeChatPersonaConfig safely fall back on empty or malformed payloads', () => {
  const ctx = normalizeBusinessContext(null);
  assert.equal(ctx.business_role, 'BUYER');
  assert.equal(ctx.communication_tone, 'PROFESIONAL_HANGAT');
  assert.deepEqual(ctx.knowledge_facts, []);

  const persona = normalizeChatPersonaConfig({ tone: 'INVALID_TONE' });
  assert.equal(persona.tone, 'RAMAH_PROFESIONAL');
  assert.equal(persona.response_length, 'SEDANG');
  assert.equal(persona.default_goal, 'JADWALKAN_MEETING');
});
