import assert from 'node:assert/strict';
import test from 'node:test';
import type { PartnerAudit, ValidDynamicRubric } from '@temuinrekan/shared';
import type { NormalizedPlace } from '../lib/placesClient.js';
import type { WorkspaceRecord } from '../middleware/workspace.js';
import {
  evaluateHardFiltersTier0,
  runAuditorAgent,
  sanitizeAndScoreAudit,
} from './auditorAgent.js';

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

const SAMPLE_RUBRIC: ValidDynamicRubric = {
  is_valid_b2b_request: true,
  rejection_reason: null,
  search_query: 'pabrik obat PBF Lampung',
  target_city: 'Lampung',
  hard_filters: [
    { field: 'business_status', expected: 'OPERATIONAL', reason: 'Wajib aktif beroperasi' },
    { field: 'has_contact', expected: 'true', reason: 'Wajib memiliki kontak resmi' },
    { field: 'city_match', expected: 'Lampung', reason: 'Harus berada di Lampung' },
    { field: 'min_rating', expected: '4.0', reason: 'Rating minimal 4.0' },
  ],
  weighted_criteria: [
    { id: 'c1', name: 'Pabrik / PBF Resmi', type: 'SEMANTIC_LLM', description: 'Bukan eceran', weight: 40 },
    { id: 'c2', name: 'Reputasi & Ulasan', type: 'NUMERIC_RULE', description: 'Rating', weight: 30 },
    { id: 'c3', name: 'Kontak & Wilayah', type: 'NUMERIC_RULE', description: 'Kontak & kota', weight: 30 },
  ],
  subtasks: ['Cari', 'Audit', 'Outreach'],
};

const GOOD_PLACE: NormalizedPlace = {
  placeId: 'sim_pbf_01',
  companyName: 'PT Farma Nusantara Lampung',
  category: 'Pabrik Farmasi & PBF',
  city: 'Bandar Lampung',
  address: 'Jl. Soekarno Hatta Km 7, Bandar Lampung, Lampung',
  businessStatus: 'OPERATIONAL',
  rating: 4.7,
  userRatingCount: 48,
  phone: '0721-555123',
  website: 'https://farmanusantara.co.id',
  types: ['pharmaceutical_company', 'wholesaler'],
  reviews: [
    {
      text: 'Distributor PBF resmi dengan pengiriman obat rutin ke apotek.',
      rating: 5,
      author: 'Apotek Jaya',
    },
  ],
  rawPlaceData: {},
};

test('evaluateHardFiltersTier0 catches CLOSED_TEMPORARILY, missing contact, city mismatch, and low rating', () => {
  assert.equal(
    evaluateHardFiltersTier0(GOOD_PLACE, SAMPLE_RUBRIC.hard_filters, 'Lampung').passed,
    true,
  );

  const closed = { ...GOOD_PLACE, businessStatus: 'CLOSED_TEMPORARILY' };
  assert.equal(
    evaluateHardFiltersTier0(closed, SAMPLE_RUBRIC.hard_filters, 'Lampung').passed,
    false,
  );

  const noContact = { ...GOOD_PLACE, phone: null, website: null };
  assert.equal(
    evaluateHardFiltersTier0(noContact, SAMPLE_RUBRIC.hard_filters, 'Lampung').passed,
    false,
  );

  const lowRating = { ...GOOD_PLACE, rating: 3.4 };
  assert.equal(
    evaluateHardFiltersTier0(lowRating, SAMPLE_RUBRIC.hard_filters, 'Lampung').passed,
    false,
  );

  const wrongCity = { ...GOOD_PLACE, city: 'Surabaya', address: 'Jl. Tunjungan, Surabaya' };
  assert.equal(
    evaluateHardFiltersTier0(wrongCity, SAMPLE_RUBRIC.hard_filters, 'Lampung').passed,
    false,
  );
});

test('sanitizeAndScoreAudit clamps awarded_score to max_weight and sums deterministically (<= 100)', () => {
  const tier0 = evaluateHardFiltersTier0(GOOD_PLACE, SAMPLE_RUBRIC.hard_filters, 'Lampung');
  const bloatedAudit: PartnerAudit = {
    passed_hard_filters: true,
    failed_filter_reason: null,
    criteria_scores: [
      {
        criterion_id: 'c1',
        criterion_name: 'Pabrik / PBF Resmi',
        max_weight: 40,
        awarded_score: 95, // intentionally exceeds max_weight 40
        evidence: 'Kategori tercatat Pabrik Farmasi & PBF dengan ulasan pengiriman rutin.',
      },
      {
        criterion_id: 'c2',
        criterion_name: 'Reputasi & Ulasan',
        max_weight: 30,
        awarded_score: 26,
        evidence: 'Rating 4.7 dari 48 ulasan mitra.',
      },
      {
        criterion_id: 'c3',
        criterion_name: 'Kontak & Wilayah',
        max_weight: 30,
        awarded_score: 28,
        evidence: 'Tersedia telepon 0721-555123 dan berlokasi di Bandar Lampung.',
      },
    ],
    executive_summary: 'Distributor PBF aktif di Bandar Lampung dengan reputasi sangat baik.',
    recommended_angle: 'Tawarkan kerja sama suplai bulanan apotek.',
  };

  const result = sanitizeAndScoreAudit(bloatedAudit, SAMPLE_RUBRIC, tier0);
  assert.equal(result.audit.criteria_scores[0]?.awarded_score, 40);
  assert.equal(result.totalScore, 94);
});

test('runAuditorAgent short-circuits LLM ($0) on Tier 0 hard-filter failure and uses LLM on Tier 0 pass', async () => {
  let llmCalls = 0;

  const failedResult = await runAuditorAgent(
    {
      workspace: MOCK_WORKSPACE,
      place: { ...GOOD_PLACE, businessStatus: 'CLOSED_TEMPORARILY' },
      rubric: SAMPLE_RUBRIC,
      goalPrompt: 'Cari pabrik obat Lampung',
    },
    {
      generateStructuredJson: (async () => {
        llmCalls += 1;
        throw new Error('Should not invoke LLM when Tier 0 fails');
      }) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(llmCalls, 0);
  assert.equal(failedResult.totalScore, 0);
  assert.equal(failedResult.audit.passed_hard_filters, false);
  assert.equal(failedResult.modelSource, 'TIER0');

  const passResult = await runAuditorAgent(
    {
      workspace: MOCK_WORKSPACE,
      place: GOOD_PLACE,
      rubric: SAMPLE_RUBRIC,
      goalPrompt: 'Cari pabrik obat Lampung',
    },
    {
      generateStructuredJson: (async () => {
        llmCalls += 1;
        return {
          data: {
            passed_hard_filters: true,
            failed_filter_reason: null,
            criteria_scores: [
              {
                criterion_id: 'c1',
                criterion_name: 'Pabrik / PBF Resmi',
                max_weight: 40,
                awarded_score: 36,
                evidence: 'Kategori Pabrik Farmasi & PBF dengan ulasan distribusi rutin.',
              },
              {
                criterion_id: 'c2',
                criterion_name: 'Reputasi & Ulasan',
                max_weight: 30,
                awarded_score: 27,
                evidence: 'Rating 4.7 dari 48 ulasan Google Places.',
              },
              {
                criterion_id: 'c3',
                criterion_name: 'Kontak & Wilayah',
                max_weight: 30,
                awarded_score: 28,
                evidence: 'Telepon 0721-555123 & berlokasi di Bandar Lampung.',
              },
            ],
            executive_summary:
              'PT Farma Nusantara Lampung memenuhi seluruh kriteria rubrik dengan bukti kuat.',
            recommended_angle: 'Ajukan penawaran kontrak pengadaan bulanan.',
          },
          modelSource: 'SYSTEM',
          modelUsed: 'deepseek-reasoner',
          promptTokens: 600,
          completionTokens: 250,
          estimatedCostIdr: 55,
        };
      }) as typeof import('../lib/llmRouter.js').generateStructuredJson,
    },
  );

  assert.equal(llmCalls, 1);
  assert.equal(passResult.totalScore, 91);
  assert.equal(passResult.audit.passed_hard_filters, true);
  assert.equal(passResult.audit.criteria_scores.length, 3);
});
