import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assess, cases, sampleReport } from './public/cases.js';

test('bilingual cases expose the same decisions and cite their evidence', () => {
  for (const language of ['ja', 'en']) {
    const results = cases.map((entry) => assess(entry, language));
    assert.deepEqual(results.map((result) => result.state), ['supported', 'conflict', 'escalate', 'supported']);
    assert.deepEqual(results.map((result) => result.evidence.map((item) => item.id)), [['C101'], ['R202', 'R203'], [], ['P301']]);
    assert.deepEqual(results[1].evidence.map((item) => item.value), [48, 24]);
    const report = sampleReport(language);
    for (const result of results) assert.ok(report.includes(result.question));
  }
});
