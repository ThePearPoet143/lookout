import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHECK_NAMES } from '../checks/names.ts';
import { fakeSettings } from '../checks/lib/fixture.ts';
import { buildRulesets, CALLER_JOB, requiredChecks } from './rulesets.ts';
import { applyRulesets, type Api } from './apply.ts';
import { loadSettings } from '../checks/lib/settings.ts';

const root = new URL('../', import.meta.url);

test('the required checks are the listed checks, as callers see them', () => {
  assert.deepEqual(requiredChecks(), CHECK_NAMES.map((name) => `${CALLER_JOB} / ${name}`));
  assert.deepEqual(requiredChecks(['a-check']), [`${CALLER_JOB} / a-check`]);
});

test("the caller job is the job that calls core.yml, in lookout and in the README", () => {
  // The caller job's block: its name line, then every line indented deeper or blank.
  // Its own `uses:` sits at four spaces, whatever keys come before or after it.
  const callerJob = (text: string) =>
    new RegExp(`^ {2}${CALLER_JOB}:\\n((?: {4,}\\S.*\\n?|[ \\t]*\\n)*)`, 'm').exec(text)?.[1] ?? '';
  for (const file of ['.github/workflows/lookout.yml', 'README.md']) {
    assert.match(callerJob(readFileSync(new URL(file, root), 'utf8')), /^ {4}uses: \S*\.github\/workflows\/core\.yml/m, file);
  }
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

test("a repo's own checks join its rule sets by their own names; other repos keep the listed checks", () => {
  const contexts = (sets: ReturnType<typeof buildRulesets>) => sets.map((s) =>
    s.rules.find((r) => r.type === 'required_status_checks')?.parameters?.required_status_checks);
  const own = [{ context: `${CALLER_JOB} / a-check` }, { context: 'tests' }];
  assert.deepEqual(contexts(buildRulesets(['a-check'], ['tests'])), [own, own]);
  assert.deepEqual(contexts(buildRulesets(['a-check'])), [[{ context: `${CALLER_JOB} / a-check` }], [{ context: `${CALLER_JOB} / a-check` }]]);
});

test("one repo in settings.json, lookout's own, also requires lookout.yml's tests job", () => {
  const workflow = readFileSync(new URL('.github/workflows/lookout.yml', root), 'utf8');
  assert.match(workflow, /^ {2}tests:\n {4}name: tests$/m);
  assert.deepEqual(loadSettings().repos.flatMap((r) => r.ownChecks ?? []), ['tests']);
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
  await applyRulesets({ repos: settings.repos, rulesetsFor: (repo) => buildRulesets(undefined, repo.ownChecks), api, dryRun: true, log: (l) => lines.push(l) });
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

test("the dry run lists a repo's own checks for that repo only", async () => {
  const { api } = fakeApi();
  const lines: string[] = [];
  const repos = [{ githubId: 1004, name: 'some-owner/some-repo', ownChecks: ['tests'] }, { githubId: 1005, name: 'some-owner/other-repo' }];
  await applyRulesets({ repos, rulesetsFor: (repo) => buildRulesets(undefined, repo.ownChecks), api, dryRun: true, log: (l) => lines.push(l) });
  const [first, second] = lines.join('\n').split('some-owner/other-repo');
  const required = (text: string) => [...text.matchAll(/required checks: (.*)/g)].map((m) => m[1]);
  assert.deepEqual(required(first), Array(2).fill([...requiredChecks(), 'tests'].join(', ')));
  assert.deepEqual(required(second), Array(2).fill(requiredChecks().join(', ')));
});

test('--repo plans only that repo; a repo not in settings.json is an error and nothing runs', async () => {
  const repos = [{ githubId: 1004, name: 'some-owner/some-repo' }, { githubId: 1005, name: 'some-owner/other-repo' }];
  const run = async (repo: string, dryRun: boolean) => {
    const { api, calls } = fakeApi();
    const lines: string[] = [];
    const done = applyRulesets({ repos, repo, rulesetsFor: () => buildRulesets(), api, dryRun, log: (l) => lines.push(l) });
    return { done, calls, lines };
  };

  const one = await run('some-owner/other-repo', true);
  await one.done;
  assert.ok(one.lines.includes('some-owner/other-repo'));
  assert.ok(!one.lines.join('\n').includes('some-owner/some-repo'));
  assert.deepEqual(one.calls, ['GET /repos/some-owner/other-repo/rulesets']);

  const missing = await run('some-owner/missing-repo', false);
  await assert.rejects(missing.done, /some-owner\/missing-repo/);
  assert.deepEqual(missing.calls, []);
});
