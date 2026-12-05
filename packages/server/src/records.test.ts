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

test('there are saved records for ci-sandbox #16 to #19', () => {
  const numbers = readRecords(new URL('../records/', import.meta.url)).map((pr) => pr.number);
  for (const n of [16, 17, 18, 19]) assert.ok(numbers.includes(n), `#${n} has a record`);
});
