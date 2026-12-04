import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_LIMITS, loadRepoSettings, REPO_SETTINGS_PATH } from './repo-settings.ts';
import { checkTitle } from '../pr-title/rule.ts';
import { checkBody } from '../pr-body/rule.ts';
import { fakeSettings } from './fixture.ts';

const root = new URL('../../', import.meta.url);

function file(content: string): string {
  const path = join(mkdtempSync(join(tmpdir(), 'lookout-')), 'lookout.json');
  writeFileSync(path, content);
  return path;
}

test("the repo's settings file sets the text limits; without one the defaults apply", () => {
  assert.deepEqual(loadRepoSettings(join(tmpdir(), 'no-such-dir', 'lookout.json')), DEFAULT_LIMITS);
  const limits = loadRepoSettings(file('{ "pr-title": { "maxLength": 80 }, "pr-body": { "maxWords": 150 } }'));
  assert.deepEqual(limits, { 'pr-title': { maxLength: 80 }, 'pr-body': { maxWords: 150 } });

  const title = `feat: ${'x'.repeat(65)} (ABC-12)`;
  assert.equal(checkTitle(title, fakeSettings('ABC')).length, 1);
  assert.deepEqual(checkTitle(title, fakeSettings('ABC'), limits['pr-title']), []);
});

test('a bad limit in the repo settings file is named', () => {
  assert.throws(() => loadRepoSettings(file('{ "pr-body": { "maxWords": "lots" } }')), /pr-body\.maxWords/);
});

test('the core checks read the repo settings file from the base branch, not the pull request', () => {
  const core = readFileSync(new URL('.github/workflows/core.yml', root), 'utf8');
  const jobs = new Map(
    core
      .split(/^ {2}(?=[\w-]+:\n)/m)
      .slice(1)
      .map((job) => [job.slice(0, job.indexOf(':')), job]),
  );
  // Every text check reads the file, and so does any other job that passes it on.
  const readers = new Set(Object.keys(DEFAULT_LIMITS));
  for (const [name, job] of jobs) if (job.includes('repo-settings:')) readers.add(name);
  assert.deepEqual([...readers].sort(), ['pr-body', 'pr-title']);
  for (const name of readers) {
    const job = jobs.get(name);
    assert.ok(job, `core.yml has no ${name} job`);
    assert.match(job, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    assert.match(job, new RegExp(`sparse-checkout: ${REPO_SETTINGS_PATH.replace(/\./g, '\\.')}\\n`));
    assert.match(job, new RegExp(`repo-settings: \\.repo/${REPO_SETTINGS_PATH.replace(/\./g, '\\.')}\\n`));
  }
});
