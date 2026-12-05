import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTitle } from './rule.ts';

test('a well-formed title passes, with no issue key', () => {
  assert.deepEqual(checkTitle('fix(report): skipped checks count separately'), []);
  assert.deepEqual(checkTitle('feat: add the checks folder'), []);
});

test('an unknown type fails', () => {
  assert.equal(checkTitle('update: a thing').length, 1);
});

test('a title without a type fails', () => {
  assert.equal(checkTitle('a thing').length, 1);
});

test('a title over 72 characters fails', () => {
  const title = `feat: ${'x'.repeat(67)}`;
  assert.ok(title.length > 72);
  assert.deepEqual(checkTitle(title), [`The title is ${title.length} characters; the most is 72.`]);
});

test('a revert title passes', () => {
  assert.deepEqual(checkTitle('revert: what is undone'), []);
});

test("GitHub's Revert button title passes as it is, even past the limit", () => {
  assert.deepEqual(checkTitle('Revert "Update CODEOWNERS"'), []);
  assert.deepEqual(checkTitle(`Revert "feat: ${'x'.repeat(66)}"`), []);
});
