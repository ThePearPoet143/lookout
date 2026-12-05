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


test('escapes markup in a pull request title', () => {
  const html = renderPullRequests([pr(3, '<script>alert(1)</script>', [])]);
  assert.ok(!html.includes('<script>'), html);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), html);
});

test('escapes markup in a check name', () => {
  const html = renderPullRequests([
    pr(4, 'fix: four (FAB-4)', [{ name: '<img src=x onerror=alert(1)>', state: 'passed' }]),
  ]);
  assert.ok(!html.includes('<img'), html);
  assert.ok(html.includes('<li>&lt;img src=x onerror=alert(1)&gt;: passed</li>'), html);
});

test('a quote in a pull request URL stays inside href', () => {
  const html = renderPullRequests([
    { ...pr(5, 'fix: five (FAB-5)', []), url: 'https://example.com/" onmouseover="alert(1)' },
  ]);
  assert.ok(html.includes('<a href="https://example.com/&quot; onmouseover=&quot;alert(1)">'), html);
});

test('required checks come first; a failed check shows its first line', () => {
  const html = renderPullRequests([
    pr(6, 'fix: six (FAB-6)', [
      { name: 'extra', state: 'passed', required: false },
      { name: 'text', state: 'failed', required: true, firstLine: 'Text check: <b>no</b> last line' },
    ]),
  ]);
  assert.ok(
    html.includes(
      '<ul><li>text (required): failed: Text check: &lt;b&gt;no&lt;/b&gt; last line</li><li>extra: passed</li></ul>',
    ),
    html,
  );
});

test("a pending check says whether it's running or hasn't reported on this commit", () => {
  const html = renderPullRequests([
    pr(7, 'fix: seven (FAB-7)', [
      { name: 'tests', state: 'pending', required: true, pending: 'running' },
      { name: 'review', state: 'pending', required: true, pending: 'not-reported' },
    ]),
  ]);
  assert.ok(html.includes('<li>tests (required): pending: running</li>'), html);
  assert.ok(html.includes("<li>review (required): pending: hasn&#39;t reported on this commit</li>"), html);
});

test('reviews include the review:ai comment', () => {
  const html = renderPullRequests([
    {
      ...pr(8, 'fix: eight (FAB-8)', []),
      reviews: [
        { author: 'owner', state: 'approved', kind: 'review' },
        { author: '<agent>', state: 'commented', kind: 'review:ai' },
      ],
    },
  ]);
  assert.ok(html.includes('Reviews: owner approved; &lt;agent&gt; commented (review:ai)'), html);
});

test('a merge shows who merged it or auto-merge, and a bypass', () => {
  const merged = (merge: PullRequest['merge']) =>
    renderPullRequests([{ ...pr(9, 'fix: nine (FAB-9)', []), state: 'merged', merge }]);
  assert.ok(merged({ by: '<owner>', autoMerge: false, bypassed: false }).includes('Merged by &lt;owner&gt;'));
  assert.ok(merged({ by: 'owner', autoMerge: true, bypassed: false }).includes('Merged by auto-merge'));
  assert.ok(
    merged({ by: 'owner', autoMerge: false, bypassed: true }).includes('Merged by owner, bypassing the rule set'),
  );
  const closed = renderPullRequests([{ ...pr(10, 'fix: ten (FAB-10)', []), state: 'closed' }]);
  assert.ok(closed.includes('Closed without merging'), closed);
});
