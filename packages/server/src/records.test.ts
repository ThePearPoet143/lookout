import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRecords } from './records.ts';

const STATES = ['passed', 'failed', 'pending', 'skipped'];

test('the saved records list ci-sandbox pull requests, each with its checks', () => {
  const prs = readRecords(new URL('../records/', import.meta.url));
  assert.ok(prs.length > 0, 'there are saved pull requests');
  for (const pr of prs) {
    assert.equal(pr.repo.name, 'ThePearPoet143/ci-sandbox');
    assert.ok(Number.isInteger(pr.number) && pr.number > 0);
    assert.ok(pr.title.length > 0);
    assert.equal(pr.url, `https://github.com/${pr.repo.name}/pull/${pr.number}`);
    assert.ok(pr.checks.length > 0, `#${pr.number} has checks`);
    for (const check of pr.checks) {
      assert.ok(check.name.length > 0);
      assert.ok(STATES.includes(check.state), `${check.state} is a known state`);
    }
  }
});


test("each saved record keeps GitHub's numeric IDs for the pull request and its repo", () => {
  const prs = readRecords(new URL('../records/', import.meta.url));
  for (const pr of prs) {
    assert.ok(Number.isInteger(pr.githubId) && pr.githubId > 0, `#${pr.number} has a numeric githubId`);
    assert.ok(
      Number.isInteger(pr.repo.githubId) && pr.repo.githubId > 0,
      `#${pr.number}'s repo has a numeric githubId`,
    );
  }
});

// ci-sandbox's "ci" rule set on dev requires these, in this order.
const REQUIRED = ['core / text', 'core / size', 'core / branch', 'tests', 'review', 'core / secrets'];

test('ci-sandbox #16–#19 are saved with their checks, required ones marked', () => {
  const prs = readRecords(new URL('../records/', import.meta.url));
  for (const number of [16, 17, 18, 19]) {
    const pr = prs.find((p) => p.number === number);
    assert.ok(pr, `#${number} is saved`);
    const required = pr.checks.filter((c) => c.required).map((c) => c.name);
    assert.deepEqual(required.toSorted(), REQUIRED.toSorted(), `#${number}'s required checks`);
  }
});

test("#19's failed text check keeps its first line", () => {
  const pr = readRecords(new URL('../records/', import.meta.url)).find((p) => p.number === 19);
  const text = pr?.checks.find((c) => c.name === 'core / text');
  assert.equal(text?.state, 'failed');
  assert.equal(
    text?.firstLine,
    "Text check: Last line: 🤖, the model and its version, then the tool, e.g. '🤖 Claude Opus 5.5 · Claude Code'",
  );
});
