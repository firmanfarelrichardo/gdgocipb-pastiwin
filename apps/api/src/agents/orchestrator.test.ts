import assert from 'node:assert/strict';
import test from 'node:test';
import type { ValidDynamicRubric } from '@temuinrekan/shared';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import { ORCHESTRATOR_SYSTEM_PROMPT, runOrchestrator } from './orchestrator.js';

const MOCK_WORKSPACE: WorkspaceRecord = {
  id: 'ws_demo_test',
  user_id: null,
  business_name: 'Apotek Sehat Lampung',
  business_type: 'Apotek & Kesehatan',
  owner_name: 'Budi Santoso',
  contact_info: '0812-3456-7890',
  test_email: null,
  byok_enabled: false,
  byok_provider: null,
  byok_api_key_encrypted: null,
  byok_reasoning_model: null,
  byok_fast_model: null,
  is_demo: true,
};

test('runOrchestrator returns ValidDynamicRubric (100 total weight) using static prefix-cache system prompt', async () => {
  let capturedSystemPrompt = '';
  let capturedTier = '';

  const validRubric: ValidDynamicRubric = {
    is_valid_b2b_request: true,
    rejection_reason: null,
    search_query: 'pabrik obat PBF farmasi',
    target_city: 'Lampung',
    hard_filters: [
      { field: 'business_status', expected: 'OPERATIONAL', reason: 'Harus aktif' },
      { field: 'min_rating', expected: '4.0', reason: 'Rating minimal 4.0' },
    ],
    weighted_criteria: [
      { id: 'c1', name: 'Pabrik / PBF', type: 'SEMANTIC_LLM', description: 'Bukan eceran', weight: 40 },
      { id: 'c2', name: 'Reputasi', type: 'NUMERIC_RULE', description: 'Rating dan ulasan', weight: 30 },
      { id: 'c3', name: 'Kontak', type: 'NUMERIC_RULE', description: 'Telepon/website', weight: 30 },
    ],
    subtasks: ['Susun rubrik', 'Cari direktori', 'Audit mitra'],
  };

  const result = await runOrchestrator(
    {
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Cari pabrik obat aktif di Lampung rating >= 4.0',
      docMode: 'FILLED_DOCX',
      scoreThreshold: 65,
    },
    {
      generateStructuredJson: (async (input) => {
        capturedSystemPrompt = input.systemPrompt;
        capturedTier = input.tier;
        return {
          data: validRubric,
          modelSource: 'SYSTEM',
          modelUsed: 'deepseek-reasoner',
          promptTokens: 500,
          completionTokens: 200,
          estimatedCostIdr: 45,
        };
      }) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(capturedSystemPrompt, ORCHESTRATOR_SYSTEM_PROMPT);
  assert.equal(capturedTier, 'REASONING');
  assert.equal(result.rubric.is_valid_b2b_request, true);
  if (result.rubric.is_valid_b2b_request) {
    const sum = result.rubric.weighted_criteria.reduce((acc, item) => acc + item.weight, 0);
    assert.equal(sum, 100);
  }
});

test('runOrchestrator handles non-B2B prompt gracefully with is_valid_b2b_request: false', async () => {
  const result = await runOrchestrator(
    {
      workspace: MOCK_WORKSPACE,
      goalPrompt: 'Buatkan resep nasi goreng spesial dan selesaikan soal integral',
      docMode: 'AI_PDF',
      scoreThreshold: 65,
    },
    {
      generateStructuredJson: (async () => ({
        data: {
          is_valid_b2b_request: false,
          rejection_reason:
            'Permintaan Anda bukan pencarian mitra B2B. Silakan tuliskan jenis pemasok atau calon klien usaha.',
        },
        modelSource: 'SYSTEM',
        modelUsed: 'deepseek-reasoner',
        promptTokens: 320,
        completionTokens: 60,
        estimatedCostIdr: 18,
      })) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(result.rubric.is_valid_b2b_request, false);
  if (!result.rubric.is_valid_b2b_request) {
    assert.ok(result.rubric.rejection_reason.length >= 5);
  }
});
