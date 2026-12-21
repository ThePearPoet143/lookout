// pnpm check: the one command, the same on a laptop and in CI.
//   pnpm check             typecheck, lint, tests (with the generated-files test), then every check
//   pnpm check <id>...     only those checks
// A check reads only the event payload in GITHUB_EVENT_PATH, never anything live.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { loadSettings } from '../lib/settings.ts';
import { buildModel } from '../model/index.ts';
import { validate } from '../model/validate.ts';

const STAGES = ['typecheck', 'lint', 'test'] as const;
const only = process.argv.slice(2);
const model = buildModel(loadSettings());
const failed: string[] = [];

const unknown = only.filter((id) => !model.checks.some((c) => c.id === id));
if (unknown.length) {
  console.error(`No check named ${unknown.join(', ')}; checks: ${model.checks.map((c) => c.id).join(', ')}.`);
  process.exit(2);
}

if (!only.length) {
  for (const stage of STAGES) {
    console.log(`\n== ${stage}`);
    const run = spawnSync('pnpm', ['run', '--silent', stage], { stdio: 'inherit' });
    if (run.status !== 0) failed.push(stage);
  }
}

const problems = validate(model);
if (problems.length) {
  console.log('\n== model');
  for (const p of problems) console.log(`  ${p}`);
  failed.push('model');
}

const eventPath = process.env.GITHUB_EVENT_PATH;
const event: unknown = eventPath ? JSON.parse(readFileSync(eventPath, 'utf8')) : undefined;

for (const check of model.checks.filter((c) => !only.length || only.includes(c.id))) {
  const read = check.read(event);
  if ('skip' in read) {
    console.log(`\n== ${check.id}: skipped\n  ${read.skip}`);
    continue;
  }
  const found = check.judge(read.input);
  console.log(`\n== ${check.id}: ${found.length ? 'failed' : 'passed'}`);
  for (const p of found) console.log(`  ${p}`);
  if (found.length) failed.push(check.id);
}

console.log(failed.length ? `\nFailed: ${failed.join(', ')}.` : '\nAll passed.');
process.exit(failed.length ? 1 : 0);
