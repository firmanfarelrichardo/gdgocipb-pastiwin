import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SCORE_THRESHOLD,
  DEMO_PRESETS,
  DynamicRubricSchema,
  PartnerAuditSchema,
  RunAgentRequestSchema,
  SseAgentEventSchema,
} from '@temuinrekan/shared';
import {
  SAMPLE_INVALID_RUBRIC,
  SAMPLE_PARTNER_AUDIT,
  SAMPLE_SSE_EVENTS,
  SAMPLE_VALID_RUBRIC,
} from './sampleRun.js';

test('D2-01 fixtures pass DynamicRubricSchema, PartnerAuditSchema, and SseAgentEventSchema', () => {
  const validRubric = DynamicRubricSchema.parse(SAMPLE_VALID_RUBRIC);
  assert.equal(validRubric.is_valid_b2b_request, true);
  if (validRubric.is_valid_b2b_request) {
    const totalWeight = validRubric.weighted_criteria.reduce((sum, item) => sum + item.weight, 0);
    assert.equal(totalWeight, 100);
  }

  const invalidRubric = DynamicRubricSchema.parse(SAMPLE_INVALID_RUBRIC);
  assert.equal(invalidRubric.is_valid_b2b_request, false);

  const audit = PartnerAuditSchema.parse(SAMPLE_PARTNER_AUDIT);
  assert.equal(audit.passed_hard_filters, true);
  assert.equal(audit.criteria_scores.length, 4);

  for (const event of SAMPLE_SSE_EVENTS) {
    const parsed = SseAgentEventSchema.parse(event);
    assert.ok(parsed.type.length > 0);
  }
});

test('DynamicRubricSchema rejects weighted criteria whose sum is not 100', () => {
  const bad = DynamicRubricSchema.safeParse({
    ...SAMPLE_VALID_RUBRIC,
    weighted_criteria: [
      { id: 'c1', name: 'A', type: 'NUMERIC_RULE', description: 'A', weight: 40 },
      { id: 'c2', name: 'B', type: 'NUMERIC_RULE', description: 'B', weight: 30 },
      { id: 'c3', name: 'C', type: 'NUMERIC_RULE', description: 'C', weight: 20 },
    ],
  });
  assert.equal(bad.success, false);
});

test('DEMO_PRESETS and DEFAULT_SCORE_THRESHOLD satisfy RunAgentRequestSchema', () => {
  assert.equal(DEFAULT_SCORE_THRESHOLD, 65);
  assert.equal(DEMO_PRESETS.length, 3);

  for (const preset of DEMO_PRESETS) {
    const parsed = RunAgentRequestSchema.safeParse({
      goalPrompt: preset.goalPrompt,
      scoreThreshold: preset.scoreThreshold,
      docMode: preset.docMode,
      useDefaultTemplate: preset.useDefaultTemplate,
      channel: preset.channel,
    });
    assert.equal(parsed.success, true, `Preset ${preset.id} harus lolos RunAgentRequestSchema`);
  }

  const missingDoc = RunAgentRequestSchema.safeParse({
    goalPrompt: 'Cari pabrik obat Lampung',
    scoreThreshold: 65,
    docMode: 'FILLED_DOCX',
    useDefaultTemplate: false,
    channel: 'WHATSAPP',
  });
  assert.equal(missingDoc.success, false);
});
