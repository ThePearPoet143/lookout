import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../lib/fixture.ts';
import { checkTitle } from './rule.ts';

const abc = fakeSettings('ABC');

test('a well-formed title passes', () => {
  assert.deepEqual(checkTitle('fix(report): skipped checks count separately (ABC-12)', abc), []);
  assert.deepEqual(checkTitle('feat: add the checks folder (ABC-2)', abc), []);
});

test('a title without the issue key fails', () => {
  assert.equal(checkTitle('fix(report): skipped checks count separately', abc).length, 1);
});

test('a title with another key fails', () => {
  assert.equal(checkTitle('fix: a thing (XYZ-12)', abc).length, 1);
});

test('a changed issue key changes what the check expects', () => {
  const title = 'fix: a thing (ABC-12)';
  assert.deepEqual(checkTitle(title, abc), []);
  const xyz = fakeSettings('XYZ');
  assert.match(checkTitle(title, xyz)[0], /\(XYZ-12\)/);
  assert.deepEqual(checkTitle('fix: a thing (XYZ-12)', xyz), []);
});

test('an unknown type fails', () => {
  assert.equal(checkTitle('update: a thing (ABC-12)', abc).length, 1);
});

test('a title over 72 characters fails', () => {
  const title = `feat: ${'x'.repeat(60)} (ABC-12)`;
  assert.ok(title.length > 72);
  assert.deepEqual(checkTitle(title, abc), [`The title is ${title.length} characters; the most is 72.`]);
});

test('a revert title passes', () => {
  assert.deepEqual(checkTitle('revert: what is undone (ABC-12)', abc), []);
});
