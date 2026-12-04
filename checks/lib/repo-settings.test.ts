import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_LIMITS, DEFAULT_SIZE, loadRepoSettings, loadSizeSettings, REPO_SETTINGS_PATH } from './repo-settings.ts';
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

test("the repo's settings file sets the size check; without one the defaults apply", () => {
  assert.deepEqual(loadSizeSettings(join(tmpdir(), 'no-such-dir', 'lookout.json')), DEFAULT_SIZE);
  assert.ok(DEFAULT_SIZE.ignored.includes('pnpm-lock.yaml'));
  const size = loadSizeSettings(file('{ "size": { "reviewFrom": "L", "failFrom": null, "ignored": ["snapshots/**"] } }'));
  assert.deepEqual(size, { sizes: DEFAULT_SIZE.sizes, reviewFrom: 'L', failFrom: null, ignored: ['snapshots/**'] });
  const own = loadSizeSettings(file('{ "size": { "sizes": { "small": 0, "big": 50 }, "reviewFrom": "big", "failFrom": null } }'));
  assert.deepEqual(own.sizes, { small: 0, big: 50 });
});

test('a bad size setting is named', () => {
  assert.throws(() => loadSizeSettings(file('{ "size": { "sizes": { "S": 0, "M": 0 } } }')), /size\.sizes/);
  assert.throws(() => loadSizeSettings(file('{ "size": { "sizes": { "S": 5 } } }')), /size\.sizes/);
  assert.throws(() => loadSizeSettings(file('{ "size": { "reviewFrom": "XXXL" } }')), /size\.reviewFrom/);
  assert.throws(() => loadSizeSettings(file('{ "size": { "failFrom": 3 } }')), /size\.failFrom/);
  assert.throws(() => loadSizeSettings(file('{ "size": { "ignored": "pnpm-lock.yaml" } }')), /size\.ignored/);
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
  assert.deepEqual([...readers].sort(), ['pr-body', 'pr-title', 'size']);
  for (const name of readers) {
    const job = jobs.get(name);
    assert.ok(job, `core.yml has no ${name} job`);
    assert.match(job, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    assert.match(job, new RegExp(`sparse-checkout: ${REPO_SETTINGS_PATH.replace(/\./g, '\\.')}\\n`));
    assert.match(job, new RegExp(`repo-settings: \\.repo/${REPO_SETTINGS_PATH.replace(/\./g, '\\.')}\\n`));
  }
});
