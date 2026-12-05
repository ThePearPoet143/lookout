import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../lib/fixture.ts';
import { checkTestFirst, type Commit } from './rule.ts';

const commit = (sha: string, subject: string, files: string[]): Commit => ({ sha: sha.repeat(40), subject, files });
const testCommit = commit('a', 'ABC-12: add failing test for a thing', ['src/thing.test.ts']);
const codeCommit = commit('b', 'ABC-12: a thing', ['src/thing.ts', 'src/thing.test.ts']);

test('code before its test commit fails, naming the commit', () => {
  const problems = checkTestFirst([codeCommit, testCommit], fakeSettings());
  assert.equal(problems.length, 1);
  assert.equal(
    problems[0],
    `Commit bbbbbbb "ABC-12: a thing" changes code (src/thing.ts) before any commit that changes only tests. ` +
      'Push the failing test in its own commit first, like "ABC-N: add failing test for …".',
  );
});

test('a commit with only tests, before the code, passes', () => {
  assert.deepEqual(checkTestFirst([testCommit, codeCommit], fakeSettings()), []);
});

test('empty and docs-only commits before the test commit are fine', () => {
  const empty = commit('c', 'ABC-12: start', []);
  const docs = commit('d', 'ABC-12: the plan', ['docs/plan.md']);
  assert.deepEqual(checkTestFirst([empty, docs, testCommit, codeCommit], fakeSettings()), []);
});

test('a test commit that also changes code does not count as the test commit', () => {
  const mixed = commit('e', 'ABC-12: a thing and its test', ['src/thing.test.ts', 'src/thing.ts']);
  assert.equal(checkTestFirst([mixed, codeCommit], fakeSettings()).length, 1);
});

test('a docs-only pull request, or one without tests, is exempt', () => {
  const docs = commit('d', 'ABC-12: the plan', ['README.md', 'docs/plan.md']);
  const code = commit('f', 'ABC-12: a tweak', ['src/thing.ts']);
  assert.deepEqual(checkTestFirst([docs], fakeSettings()), []);
  assert.deepEqual(checkTestFirst([code], fakeSettings()), []);
});

test('test files are known by name or folder', () => {
  for (const file of ['a/b.test.ts', 'a/b.spec.js', 'a/__tests__/b.ts', 'tests/b.py', 'test/b.rb', 'a/test_b.py', 'a/b_test.go']) {
    const test = commit('a', 'ABC-12: add failing test', [file]);
    assert.deepEqual(checkTestFirst([test, codeCommit], fakeSettings()), [], file);
  }
});
