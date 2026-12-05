import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCommits } from './commits.ts';

// A repo with dev, a branch off it, a commit on dev after, and the branch merging dev in.
function repoWithMergedDev() {
  const repo = mkdtempSync(join(tmpdir(), 'lookout-branch-'));
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const commit = (message: string) => git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '--quiet', '--allow-empty', '-m', message);
  git('init', '--quiet', '--initial-branch=dev');
  commit('ABC-1: the start');
  git('switch', '--quiet', '-c', 'abc-12-a-thing');
  commit('ABC-12: add failing test for a thing\n\nThe body is not the subject.');
  git('switch', '--quiet', 'dev');
  commit('ABC-13: another thing');
  git('switch', '--quiet', 'abc-12-a-thing');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'merge', '--quiet', '--no-ff', '--no-edit', 'dev');
  commit('ABC-12: a thing');
  return { repo, head: git('rev-parse', 'HEAD') };
}

test("lists the pull request's own commits, oldest first, and marks merges of the base branch", () => {
  const { repo, head } = repoWithMergedDev();
  const commits = readCommits(repo, 'dev', head);
  assert.deepEqual(
    commits.map((c) => [c.subject, c.mergesBase]),
    [
      ['ABC-12: add failing test for a thing', false],
      ["Merge branch 'dev' into abc-12-a-thing", true],
      ['ABC-12: a thing', false],
    ],
  );
  assert.match(commits[0].sha, /^[0-9a-f]{40}$/);
});

test('a merge of a branch that is not on the base is not marked', () => {
  const { repo } = repoWithMergedDev();
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const id = ['-c', 'user.name=test', '-c', 'user.email=test@example.com'];
  git('switch', '--quiet', '-c', 'abc-13-other', 'dev');
  git(...id, 'commit', '--quiet', '--allow-empty', '-m', 'ABC-13: other');
  git('switch', '--quiet', 'abc-12-a-thing');
  git(...id, 'merge', '--quiet', '--no-ff', '--no-edit', 'abc-13-other');
  const commits = readCommits(repo, 'dev', git('rev-parse', 'HEAD'));
  const last = commits.at(-1);
  assert.equal(last?.subject, "Merge branch 'abc-13-other' into abc-12-a-thing");
  assert.equal(last?.mergesBase, false);
});
