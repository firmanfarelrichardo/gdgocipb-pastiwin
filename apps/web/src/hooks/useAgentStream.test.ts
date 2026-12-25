import assert from 'node:assert/strict';
import test from 'node:test';
import { SAMPLE_SSE_EVENTS, SAMPLE_VALID_RUBRIC } from '../mocks/sampleRun.js';
import { extractRubricFromSseEvent, sseEventToTraceStep } from './useAgentStream.js';

test('extractRubricFromSseEvent extracts ValidDynamicRubric from RUBRIC_CREATED event', () => {
  const rubricEvent = SAMPLE_SSE_EVENTS[0]!;
  const extracted = extractRubricFromSseEvent(rubricEvent);
  assert.notEqual(extracted, null);
  assert.equal(extracted?.target_city, 'Lampung');
  assert.equal(
    extracted?.weighted_criteria.reduce((sum, item) => sum + item.weight, 0),
    100,
  );
  assert.equal(SAMPLE_VALID_RUBRIC.is_valid_b2b_request, true);
});

test('sseEventToTraceStep maps all official SSE event types cleanly', () => {
  const steps = SAMPLE_SSE_EVENTS.map((event, index) => sseEventToTraceStep(event, index));
  assert.equal(steps.length, 6);
  assert.equal(steps[0]?.agent, 'Orchestrator');
  assert.equal(steps[1]?.tool, 'search_business_directory');
  assert.equal(steps[2]?.status, 'done');
  assert.equal(steps[4]?.summary.includes('PENDING_APPROVAL'), true);
  assert.equal(steps[5]?.tool, 'pipeline_complete');

  const errorStep = sseEventToTraceStep(
    {
      type: 'ERROR',
      timestamp: '2026-12-20T14:02:26.000Z',
      agent: 'Mini CEO Orchestrator',
      status: 'error',
      payload: {
        code: 'NON_B2B_REQUEST',
        message: 'Permintaan bukan pencarian B2B.',
      },
    },
    6,
  );
  assert.equal(errorStep.status, 'error');
  assert.equal(errorStep.summary, 'Permintaan bukan pencarian B2B.');
});
