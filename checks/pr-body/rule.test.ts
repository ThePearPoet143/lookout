import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBody } from './rule.ts';

const good = `## Problem

The report counted skipped checks as passed.

## Change

Skipped checks get their own count in the report.

## Scope

The report only.

## Verification

- Red: the new test failed before the change.
- Green: every test passes.
- Not checked: nothing; the change is covered by its test.

🤖 Claude Opus 5.5 · Claude Code`;

test('a well-formed description passes', () => {
  assert.deepEqual(checkBody(good), []);
  assert.deepEqual(checkBody(good.replace(/\n/g, '\r\n')), []);
});

test('an empty description fails', () => {
  assert.equal(checkBody(null).length, 1);
  assert.equal(checkBody('').length, 1);
});

test('a missing section fails', () => {
  assert.equal(checkBody(good.replace('## Scope', '## Range')).length, 1);
});

test('sections out of order fail', () => {
  const swapped = good.replace('## Problem', '## TEMP').replace('## Change', '## Problem').replace('## TEMP', '## Change');
  assert.equal(checkBody(swapped).length, 1);
});

test('Verification without a "Not checked:" line fails', () => {
  assert.deepEqual(checkBody(good.replace('- Not checked:', '- Skipped:')), ['Verification needs a "- Not checked:" line.']);
});

test('a "Not checked:" line outside Verification does not count', () => {
  const moved = good.replace('- Not checked: nothing; the change is covered by its test.', '').replace('The report only.', '- Not checked: x');
  assert.equal(checkBody(moved).length, 1);
});

test('Problem and Change over 120 words fail', () => {
  const long = good.replace('The report counted skipped checks as passed.', 'word '.repeat(120));
  assert.match(checkBody(long)[0], /words; the most is 120/);
});
