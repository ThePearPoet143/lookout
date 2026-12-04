import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTitle } from './rule.ts';

test('a well-formed title passes', () => {
  assert.deepEqual(checkTitle('fix(report): skipped checks count separately (FAB-12)', 'FAB'), []);
  assert.deepEqual(checkTitle('feat: add the checks folder (FAB-2)', 'FAB'), []);
});

test('a title without the issue key fails', () => {
  assert.equal(checkTitle('fix(report): skipped checks count separately', 'FAB').length, 1);
});

test('a title with another prefix fails', () => {
  assert.equal(checkTitle('fix: a thing (HQ-12)', 'FAB').length, 1);
});

test('an unknown type fails', () => {
  assert.equal(checkTitle('update: a thing (FAB-12)', 'FAB').length, 1);
});

test('a title over 72 characters fails', () => {
  const title = `feat: ${'x'.repeat(60)} (FAB-12)`;
  assert.ok(title.length > 72);
  assert.deepEqual(checkTitle(title, 'FAB'), [`The title is ${title.length} characters; the most is 72.`]);
});

test('a bad issue prefix input is reported', () => {
  assert.match(checkTitle('feat: a thing (FAB-1)', 'fab')[0], /issue-prefix/);
});
