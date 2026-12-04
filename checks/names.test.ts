import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHECK_NAMES } from './names.ts';

const root = new URL('../', import.meta.url);
const core = readFileSync(new URL('.github/workflows/core.yml', root), 'utf8');
const own = readFileSync(new URL('.github/workflows/lookout.yml', root), 'utf8');

// Reads the jobs block of a workflow: each job id at two spaces, its name at four.
function jobsOf(workflow: string): { id: string; name: string; uses: string[]; text: string }[] {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n'));
  return [...jobs.matchAll(/^ {2}([\w-]+):\n((?: {4}.*\n|\s*\n)*)/gm)].map((m) => ({
    id: m[1],
    name: m[2].match(/^ {4}name: (.+)$/m)?.[1] ?? '',
    uses: [...m[2].matchAll(/uses: (\.\/\S+)/g)].map((u) => u[1]),
    text: m[2],
  }));
}

// The check jobs of core.yml; the report job comes after them.
function coreJobs() {
  return jobsOf(core).filter((j) => j.id !== 'report');
}

function reportJob() {
  const job = jobsOf(core).find((j) => j.id === 'report');
  assert.ok(job, 'core.yml has a report job');
  return job;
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

test('each check job gives its first line to the report', () => {
  for (const job of coreJobs()) {
    assert.match(job.text, /^ {4}outputs:\n {6}first-line: \$\{\{ steps\.check\.outputs\.first-line \}\}$/m, job.id);
    assert.match(job.text, new RegExp(`^ {6}- id: check\\n {8}uses: \\./\\.lookout/checks/${job.name}$`, 'm'), job.id);
  }
});

test('the report waits for every listed check, runs unless cancelled, and only writes pull requests', () => {
  const job = reportJob();
  assert.equal(job.name, 'report');
  assert.match(job.text, new RegExp(`^ {4}needs: \\[${CHECK_NAMES.join(', ')}\\]$`, 'm'));
  assert.match(job.text, /^ {4}if: \$\{\{ !cancelled\(\) \}\}$/m);
  assert.match(job.text, /^ {4}permissions:\n {6}contents: read\n {6}pull-requests: write\n {4}\S/m);
  assert.match(job.text, /^ {6}- uses: \.\/\.lookout\/checks\/report$/m);
  assert.match(job.text, /^ {10}needs: \$\{\{ toJSON\(needs\) \}\}$/m);
});

test("lookout's own pull requests let the report write its comment", () => {
  const caller = jobsOf(own).find((j) => j.id === 'lookout');
  assert.ok(caller);
  assert.match(caller.text, /^ {4}permissions:\n {6}contents: read\n {6}pull-requests: write\n/m);
});
