import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHECK_NAMES } from '../checks/names.ts';
import { fakeSettings } from '../checks/lib/fixture.ts';
import { buildRulesets, CALLER_JOB, requiredChecks } from './rulesets.ts';
import { applyRulesets, type Api } from './apply.ts';

const root = new URL('../', import.meta.url);

test('the required checks are the listed checks, as callers see them', () => {
  assert.deepEqual(requiredChecks(), CHECK_NAMES.map((name) => `${CALLER_JOB} / ${name}`));
  assert.deepEqual(requiredChecks(['a-check']), [`${CALLER_JOB} / a-check`]);
});

test("the caller job is the job that calls core.yml, in lookout and in the README", () => {
  const caller = new RegExp(`^ {2}${CALLER_JOB}:\\n {4}uses: \\S*\\.github/workflows/core\\.yml`, 'm');
  assert.match(readFileSync(new URL('.github/workflows/lookout.yml', root), 'utf8'), caller);
  assert.match(readFileSync(new URL('README.md', root), 'utf8'), caller);
});

test('dev and main each get pull requests only, one approval, no force-push, no deleting, the checks', () => {
  const sets = buildRulesets(['a-check', 'b-check']);
  assert.deepEqual(sets.map((s) => s.conditions.ref_name.include), [['refs/heads/dev'], ['refs/heads/main']]);
  for (const set of sets) {
    assert.equal(set.target, 'branch');
    assert.equal(set.enforcement, 'active');
    assert.deepEqual(set.bypass_actors, []);
    const rule = (type: string) => set.rules.find((r) => r.type === type);
    assert.ok(rule('deletion'));
    assert.ok(rule('non_fast_forward'));
    assert.equal(rule('pull_request')?.parameters?.required_approving_review_count, 1);
    assert.deepEqual(rule('required_status_checks')?.parameters?.required_status_checks,
      [{ context: `${CALLER_JOB} / a-check` }, { context: `${CALLER_JOB} / b-check` }]);
  }
});

// A fake GitHub API that records each call and knows one existing rule set.
function fakeApi(): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const api: Api = async (method, path) => {
    calls.push(`${method} ${path}`);
    if (method === 'GET' && path.endsWith('/rulesets')) return { status: 200, data: [{ id: 7, name: 'lookout: dev' }] };
    if (method === 'GET') return { status: 200, data: { id: 7, name: 'lookout: dev', rules: [] } };
    return { status: 200, data: {} };
  };
  return { api, calls };
}

test('a dry run lists the rules it would apply and changes nothing', async () => {
  const { api, calls } = fakeApi();
  const lines: string[] = [];
  const settings = fakeSettings();
  await applyRulesets({ repos: settings.repos, rulesets: buildRulesets(), api, dryRun: true, log: (l) => lines.push(l) });
  const out = lines.join('\n');

  assert.ok(calls.length > 0, 'the dry run reads the current rule sets');
  assert.deepEqual(calls.filter((c) => !c.startsWith('GET ')), [], 'a dry run only reads');
  assert.match(out, /dry run/i);
  assert.match(out, new RegExp(settings.repos[0].name));
  for (const branch of ['dev', 'main']) assert.match(out, new RegExp(`refs/heads/${branch}`));
  assert.match(out, /would update.*lookout: dev/i);
  assert.match(out, /would create.*lookout: main/i);
  assert.match(out, /changes only through pull requests/i);
  assert.match(out, /1 approval/i);
  assert.match(out, /no force-push/i);
  assert.match(out, /no deleting/i);
  for (const check of requiredChecks()) assert.ok(out.includes(check), `lists ${check}`);
});
