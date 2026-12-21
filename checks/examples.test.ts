// Each check's examples are its tests: a passing example must pass, a failing one must fail.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSettings } from '../lib/settings.ts';
import { buildModel } from '../model/index.ts';

const { checks } = buildModel(loadSettings());

for (const check of checks) {
  for (const example of check.examples.passing) {
    test(`${check.id} passes: ${JSON.stringify(example.input)}`, () => {
      assert.deepEqual(check.judge(example.input), [], example.note);
    });
  }
  for (const example of check.examples.failing) {
    test(`${check.id} fails: ${JSON.stringify(example.input)}`, () => {
      assert.notDeepEqual(check.judge(example.input), [], example.note);
    });
  }
}
