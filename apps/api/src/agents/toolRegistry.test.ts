import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FORBIDDEN_SEND_TOOL_PATTERNS,
  REGISTERED_TOOL_NAMES,
  TOOL_DEFINITIONS,
  assertHardLockCompliance,
} from './toolRegistry.js';

test('toolRegistry enforces FR-03 Architectural Hard Lock with exactly 7 allowed tools', () => {
  assertHardLockCompliance();
  assert.equal(TOOL_DEFINITIONS.length, 7);
  assert.deepEqual([...REGISTERED_TOOL_NAMES], [
    'plan_subtasks',
    'search_business_directory',
    'evaluate_partner_rubric',
    'upsert_lead_crm',
    'prepare_cooperation_doc',
    'stage_outreach_draft',
    'revise_outreach_draft',
  ]);

  for (const name of REGISTERED_TOOL_NAMES) {
    for (const pattern of FORBIDDEN_SEND_TOOL_PATTERNS) {
      assert.equal(pattern.test(name), false, `Forbidden tool pattern matched: ${name}`);
    }
  }
});
