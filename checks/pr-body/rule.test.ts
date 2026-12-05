import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../lib/fixture.ts';
import { checkBody } from './rule.ts';

const abc = fakeSettings('ABC');
const repo = 'some-owner/some-repo';

const opening = 'The report counted skipped checks as passed. Skipped checks now get their own count.';

const good = `Fixes ABC-12
Related: ABC-9

${opening}

## Proof

ci-sandbox#28 shows the skipped count.

## Tests

- Failing test pushed first, in its own commit, and it failed.
- After the change: every test passes.

## Not in this change

- Forks.

<details><summary>Sources</summary>

A quote.
</details>

---
- Written by Some Model 1, in Some Tool
- Checked by some-owner
`;

const check = (body: string | null, title = 'fix(report): skipped checks count separately') =>
  checkBody(body, abc, undefined, { title, repo });

test('a description in the shape passes', () => {
  assert.deepEqual(check(good), []);
  assert.deepEqual(check(good.replace(/\n/g, '\r\n')), []);
  assert.deepEqual(check(good.replace('Related: ABC-9\n', '')), []);
});

test('a description without the "Fixes" first line fails', () => {
  assert.deepEqual(check(good.replace('Fixes ABC-12\n', '')), [
    'The description\'s first line must be "Fixes ABC-N", with N the number of the issue it fixes.',
  ]);
  assert.equal(check(good.replace('Fixes ABC-12', 'Fixes XYZ-12')).length, 1);
  assert.equal(check(`Some words.\n\n${good}`).length, 1);
});

test('an unfilled "Fixes ABC-0" first line fails, asking for the real issue', () => {
  assert.deepEqual(check(good.replace('Fixes ABC-12', 'Fixes ABC-0')), [
    'The description\'s first line must be "Fixes ABC-N", with N the number of the issue it fixes.',
  ]);
});

test('a description without an opening paragraph fails', () => {
  assert.deepEqual(check(good.replace(`${opening}\n\n`, '')), [
    'The description needs an opening paragraph before the first section: what was wrong, and what happens now.',
  ]);
});

test('an opening paragraph over 80 words fails', () => {
  const long = good.replace(opening, 'word '.repeat(81));
  assert.deepEqual(check(long), ['The opening paragraph is 81 words; the most is 80.']);
  assert.deepEqual(check(good.replace(opening, 'word '.repeat(80))), []);
});

test("the repo's word limit replaces the default for the opening", () => {
  const long = good.replace(opening, 'word '.repeat(130));
  assert.equal(check(long).length, 1);
  assert.deepEqual(checkBody(long, abc, { maxWords: 150 }, { title: 'fix: x', repo }), []);
});

test('each missing section fails with its own message', () => {
  for (const name of ['Proof', 'Tests', 'Not in this change']) {
    const missing = good.replace(`## ${name}\n`, `## Other\n`);
    assert.ok(check(missing).includes(`The description needs a "## ${name}" section.`), name);
  }
});

test('the description ends with a "---" line, then who wrote it and who checked it', () => {
  assert.deepEqual(check(good.replace('- Written by Some Model 1, in Some Tool\n', '')), [
    'After the closing "---" line, the description needs a "- Written by <model>, in <tool>" line.',
  ]);
  assert.deepEqual(check(good.replace('- Checked by some-owner\n', '')), [
    'After the closing "---" line, the description needs a "- Checked by <who>" line.',
  ]);
  assert.deepEqual(check(good.replace('---\n', '')), [
    'The description must end with a "---" line, then "- Written by <model>, in <tool>" and "- Checked by <who>".',
  ]);
});

test('a description with the old "## Who did the work" heading fails, pointing to the "---" ending', () => {
  const old = good.replace('---\n', '## Who did the work\n\n');
  assert.deepEqual(check(old), [
    '"## Who did the work" is no longer used: end the description with a "---" line, then "- Written by <model>, in <tool>" and "- Checked by <who>".',
  ]);
});

test('an empty description fails', () => {
  assert.ok(check(null).length > 1);
  assert.ok(check('').length > 1);
});

// Exactly what GitHub's Revert button wrote for ci-sandbox#32.
test("GitHub's Revert button pull request passes as it is", () => {
  assert.deepEqual(check(`Reverts ${repo}#13`, 'Revert "Update CODEOWNERS"'), []);
});

test('a revert is exempt from the shape but must name the pull request it undoes', () => {
  assert.deepEqual(check('Reverts #110', 'revert: what is undone'), []);
  assert.deepEqual(check('Reverts #110', 'revert(report): what is undone'), []);
  const message = `A revert needs a "Reverts #N" or "Reverts ${repo}#N" line naming the pull request it undoes.`;
  assert.deepEqual(check('Undoes the report change.', 'revert: what is undone'), [message]);
  assert.deepEqual(check('Undoes the report change.', 'Revert "Update CODEOWNERS"'), [message]);
});

test("a revert naming another repo's pull request fails", () => {
  assert.equal(check('Reverts other-owner/other-repo#13', 'Revert "Update CODEOWNERS"').length, 1);
});
