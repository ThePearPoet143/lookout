import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const daily = readFileSync(new URL('.github/workflows/daily.yml', root), 'utf8');

// The block of one job in the workflow: its lines at four spaces or more.
function job(id: string): string {
  const m = daily.match(new RegExp(`^ {2}${id}:\\n((?: {4}.*\\n|\\s*\\n)*)`, 'm'));
  assert.ok(m, `daily.yml has a ${id} job`);
  return m[1];
}

test('the daily jobs run on a schedule, once a day, and by hand', () => {
  assert.match(daily, /^on:\n {2}schedule:\n {4}- cron: '\d{1,2} \d{1,2} \* \* \*'\n {2}workflow_dispatch:/m);
});

test('each daily job runs its own action, a node24 action run from a .ts file', () => {
  for (const name of ['links', 'issue-audit']) {
    const text = job(name);
    assert.match(text, /^ {4}timeout-minutes: \d+$/m, name);
    assert.match(text, new RegExp(`^ {6}- uses: \\./daily/${name}$`, 'm'), name);
    const action = readFileSync(new URL(`daily/${name}/action.yml`, root), 'utf8');
    assert.match(action, /^ {2}using: node24$/m);
    const main = action.match(/^ {2}main: (\S+\.ts)$/m)?.[1];
    assert.ok(main && existsSync(new URL(`daily/${name}/${main}`, root)), `daily/${name} runs a .ts file`);
  }
});

test('the daily jobs only read the repo and get no secrets', () => {
  assert.match(daily, /^permissions:\n {2}contents: read\n\n/m);
  assert.doesNotMatch(daily, /secrets\./);
});
