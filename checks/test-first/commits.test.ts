import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readCommits } from './commits.ts';

// A repo with dev, a branch with an empty commit, a test commit and a code
// commit, and a merge of dev in between that brings in another file.
function repoWithBranch() {
  const repo = mkdtempSync(join(tmpdir(), 'lookout-test-first-'));
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const id = ['-c', 'user.name=test', '-c', 'user.email=test@example.com'];
  const commit = (message: string, files: Record<string, string> = {}) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, path)), { recursive: true });
      writeFileSync(join(repo, path), text);
    }
    git('add', '--all');
    git(...id, 'commit', '--quiet', '--allow-empty', '-m', message);
  };
  git('init', '--quiet', '--initial-branch=dev');
  commit('ABC-1: the start', { 'README.md': 'a repo\n' });
  git('switch', '--quiet', '-c', 'abc-12-a-thing');
  commit('ABC-12: start');
  commit('ABC-12: add failing test for a thing', { 'src/thing.test.ts': 'test\n' });
  git('switch', '--quiet', 'dev');
  commit('ABC-13: another thing', { 'src/other.ts': 'other\n' });
  git('switch', '--quiet', 'abc-12-a-thing');
  git(...id, 'merge', '--quiet', '--no-ff', '--no-edit', 'dev');
  commit('ABC-12: a thing', { 'src/thing.ts': 'thing\n', 'src/thing.test.ts': 'test 2\n' });
  return { repo, head: git('rev-parse', 'HEAD') };
}

test("lists the pull request's own commits, oldest first, with the files each changes", () => {
  const { repo, head } = repoWithBranch();
  const commits = readCommits(repo, 'dev', head);
  assert.deepEqual(
    commits.map((c) => [c.subject, c.files]),
    [
      ['ABC-12: start', []],
      ['ABC-12: add failing test for a thing', ['src/thing.test.ts']],
      ['ABC-12: a thing', ['src/thing.test.ts', 'src/thing.ts']],
    ],
  );
  assert.match(commits[0].sha, /^[0-9a-f]{40}$/);
});
