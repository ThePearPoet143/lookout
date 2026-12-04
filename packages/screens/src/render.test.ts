import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PullRequest } from '@lookout/shared-types';
import { renderPullRequests } from './render.ts';

const pr = (number: number, title: string, checks: PullRequest['checks']): PullRequest => ({
  githubId: 1000 + number,
  repo: { githubId: 1004, name: 'ThePearPoet143/ci-sandbox' },
  number,
  title,
  url: `https://github.com/ThePearPoet143/ci-sandbox/pull/${number}`,
  checks,
});

test('lists each pull request, linked, with each of its checks', () => {
  const html = renderPullRequests([
    pr(2, 'feat: two (FAB-2)', [
      { name: 'pr-title', state: 'passed' },
      { name: 'pr-body', state: 'failed' },
    ]),
    pr(1, 'fix: one (FAB-1)', [{ name: 'pr-title', state: 'pending' }]),
  ]);
  assert.equal(
    html,
    '<ul>' +
      '<li><a href="https://github.com/ThePearPoet143/ci-sandbox/pull/2">ThePearPoet143/ci-sandbox #2</a> feat: two (FAB-2)' +
      '<ul><li>pr-title: passed</li><li>pr-body: failed</li></ul></li>' +
      '<li><a href="https://github.com/ThePearPoet143/ci-sandbox/pull/1">ThePearPoet143/ci-sandbox #1</a> fix: one (FAB-1)' +
      '<ul><li>pr-title: pending</li></ul></li>' +
      '</ul>',
  );
});

