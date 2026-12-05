import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHECK_NAMES } from './checks/names.ts';
import { checkBody } from './checks/pr-body/rule.ts';
import { loadSettings } from './checks/lib/settings.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test("CLAUDE.md imports AGENTS.md, so Claude Code loads the same rules", () => {
  const lines = read('CLAUDE.md').split('\n').map((l) => l.trim()).filter(Boolean);
  assert.equal(lines[0], '@AGENTS.md');
});

test('the pull request template, left unfilled, fails only for its "Fixes" line', () => {
  const key = loadSettings().tracker.team.key;
  assert.deepEqual(checkBody(read('.github/pull_request_template.md'), loadSettings()), [
    `The description's first line must be "Fixes ${key}-N", with N the number of the issue it fixes.`,
  ]);
});

// Linear links, and on merge may close, any issue named after Fixes, Closes or
// Resolves, so examples use a number that is no issue's, like KEY-N.
test('the rules and the template give no real issue key as an example', () => {
  const key = loadSettings().tracker.team.key;
  const realKey = new RegExp(`\\b${key}-[1-9]\\d*\\b`);
  const template = read('.github/pull_request_template.md').split('\n').slice(1).join('\n');
  assert.doesNotMatch(template, realKey);
  const examples = read('AGENTS.md').match(/`[^`]*`/g) ?? [];
  for (const example of examples) assert.doesNotMatch(example, realKey, example);
});

// The rows of the table in docs/rules.md: rule, kind, enforced by, why.
function ruleRows(): { rule: string; kind: string; by: string; why: string }[] {
  return read('docs/rules.md')
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) => {
      const [rule, kind, by, why] = l.slice(1, -1).split('|').map((c) => c.trim());
      return { rule, kind, by, why };
    });
}

test('every rule is a check or judgment, with a reason', () => {
  const rows = ruleRows();
  assert.ok(rows.length > 10, 'the table lists the rules');
  for (const row of rows) {
    assert.match(row.kind, /^(check|judgment)$/, row.rule);
    assert.ok(row.why, `${row.rule} says why`);
  }
});

test('every check rule names a listed check, a rule set, a test or an issue', () => {
  const key = loadSettings().tracker.team.key;
  for (const row of ruleRows().filter((r) => r.kind === 'check')) {
    const named = [...row.by.matchAll(/`([a-z-]+)`/g)].map((m) => m[1]);
    for (const name of named) assert.ok((CHECK_NAMES as readonly string[]).includes(name), `${name} is in checks/names.ts`);
    const enforced = named.length > 0 || /rule set|lookout's tests/.test(row.by) || new RegExp(`\\b${key}-\\d+\\b`).test(row.by);
    assert.ok(enforced, `${row.rule} names what enforces it`);
  }
});
