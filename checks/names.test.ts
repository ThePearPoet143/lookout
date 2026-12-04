import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHECK_NAMES } from './names.ts';

const root = new URL('../', import.meta.url);
const core = readFileSync(new URL('.github/workflows/core.yml', root), 'utf8');

// Reads the jobs block of core.yml: each job id at two spaces, its name at four.
function coreJobs(): { id: string; name: string; uses: string[] }[] {
  const jobs = core.slice(core.indexOf('\njobs:\n'));
  return [...jobs.matchAll(/^ {2}([\w-]+):\n((?: {4}.*\n|\s*\n)*)/gm)].map((m) => ({
    id: m[1],
    name: m[2].match(/^ {4}name: (.+)$/m)?.[1] ?? '',
    uses: [...m[2].matchAll(/uses: (\.\/\S+)/g)].map((u) => u[1]),
  }));
}

test('the names are unique, lower-case words joined by hyphens', () => {
  assert.equal(new Set(CHECK_NAMES).size, CHECK_NAMES.length);
  for (const name of CHECK_NAMES) assert.match(name, /^[a-z]+(-[a-z]+)*$/);
});

test('core.yml has one job per listed check, named and keyed by it', () => {
  const jobs = coreJobs();
  assert.deepEqual(jobs.map((j) => j.name), [...CHECK_NAMES]);
  assert.deepEqual(jobs.map((j) => j.id), [...CHECK_NAMES]);
});

test("each core job runs its own check's action", () => {
  for (const job of coreJobs()) assert.deepEqual(job.uses, [`./.lookout/checks/${job.name}`]);
});

test('each listed check is a node24 action run from a .ts file', () => {
  for (const name of CHECK_NAMES) {
    const action = readFileSync(new URL(`checks/${name}/action.yml`, root), 'utf8');
    assert.match(action, new RegExp(`^name: ${name}$`, 'm'));
    assert.match(action, /^ {2}using: node24$/m);
    const main = action.match(/^ {2}main: (\S+\.ts)$/m)?.[1];
    assert.ok(main, `checks/${name}/action.yml runs a .ts file`);
    assert.ok(existsSync(new URL(`checks/${name}/${main}`, root)), `checks/${name}/${main} exists`);
  }
});
