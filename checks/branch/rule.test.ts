import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../lib/fixture.ts';
import { checkBranch, type Commit } from './rule.ts';

const abc = fakeSettings('ABC');
const branch = { base: 'dev', head: 'someone/abc-12-a-thing' };
const commit = (subject: string, mergesBase = false): Commit => ({ sha: '1234567890abcdef', subject, mergesBase });

test('a pull request into dev whose commits name the branch key passes', () => {
  assert.deepEqual(checkBranch(branch, [commit('ABC-12: add failing test for a thing'), commit('ABC-12: a thing')], abc), []);
});

test('a commit subject without the issue key fails, naming the commit', () => {
  const problems = checkBranch(branch, [commit('ABC-12: a thing'), commit('a thing without its key')], abc);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^Commit 1234567 "a thing without its key" must start with the issue key, like "ABC-N: "\.$/);
});

test('a commit subject over 72 characters fails', () => {
  const long = `ABC-12: ${'a'.repeat(65)}`;
  assert.equal(long.length, 73);
  assert.deepEqual(checkBranch(branch, [commit(long.slice(0, 72))], abc), []);
  const problems = checkBranch(branch, [commit(long)], abc);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /is 73 characters; the most is 72\./);
});

test("a commit naming another issue than the branch's fails", () => {
  const problems = checkBranch(branch, [commit('ABC-12: a thing'), commit('ABC-13: another thing')], abc);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /names ABC-13; the branch names ABC-12\./);
});

test('a branch name without the issue key fails', () => {
  const problems = checkBranch({ base: 'dev', head: 'someone/a-thing' }, [commit('ABC-12: a thing')], abc);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^The branch name "someone\/a-thing" must hold the issue key, like abc-N-what-it-does\.$/);
});

test('the key in the branch name must be a whole key', () => {
  assert.equal(checkBranch({ base: 'dev', head: 'someone/xabc-12-a-thing' }, [commit('ABC-12: a thing')], abc).length, 1);
  assert.equal(checkBranch({ base: 'dev', head: 'someone/abc-123-a-thing' }, [commit('ABC-12: a thing')], abc).length, 1);
  assert.deepEqual(checkBranch({ base: 'dev', head: 'ABC-12' }, [commit('ABC-12: a thing')], abc), []);
});

test('a merge commit that brings in the base branch is allowed', () => {
  const merge = commit("Merge branch 'dev' into someone/abc-12-a-thing", true);
  assert.deepEqual(checkBranch(branch, [commit('ABC-12: a thing'), merge], abc), []);
});

test('any other merge commit follows the subject rules', () => {
  const merge = commit("Merge branch 'someone/abc-13-other' into someone/abc-12-a-thing", false);
  assert.equal(checkBranch(branch, [commit('ABC-12: a thing'), merge], abc).length, 1);
});

test('a pull request into another branch than dev fails', () => {
  const problems = checkBranch({ base: 'some-branch', head: branch.head }, [commit('ABC-12: a thing')], abc);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^The pull request targets some-branch; it must target dev\. Only a release pull request, dev into main, may target main\.$/);
});

test('only a release pull request, dev into main, may target main', () => {
  assert.equal(checkBranch({ base: 'main', head: branch.head }, [commit('ABC-12: a thing')], abc).length, 1);
  const release = [commit('ABC-12: a thing'), commit('ABC-13: another thing'), commit('Merge pull request #8 from a/b')];
  assert.deepEqual(checkBranch({ base: 'main', head: 'dev' }, release, abc), []);
});

test('a changed issue key changes what the check expects', () => {
  const xyz = fakeSettings('XYZ');
  assert.deepEqual(checkBranch({ base: 'dev', head: 'xyz-4-a-thing' }, [commit('XYZ-4: a thing')], xyz), []);
  assert.match(checkBranch(branch, [commit('ABC-12: a thing')], xyz)[0], /xyz-N-what-it-does/);
});
