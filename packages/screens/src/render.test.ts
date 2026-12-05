import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CheckState, Field, PullRequestView } from '@lookout/shared-types';
import { renderPullRequests } from './render.ts';

// The fixtures are views the server would send: every value known, from a saved record.
const known = <T>(value: T, field: string): Field<T> => ({
  known: true,
  value,
  source: { kind: 'saved-record', file: 'test.json', field },
});

const pr = (
  number: number,
  title: string,
  checks: { name: string; state: CheckState }[],
): PullRequestView => ({
  githubId: known(1000 + number, 'githubId'),
  repo: { githubId: known(1004, 'repo.githubId'), name: known('ThePearPoet143/ci-sandbox', 'repo.name') },
  number: known(number, 'number'),
  title: known(title, 'title'),
  url: known(`https://github.com/ThePearPoet143/ci-sandbox/pull/${number}`, 'url'),
  checks: known(
    checks.map((c, i) => ({ name: known(c.name, `checks[${i}].name`), state: known(c.state, `checks[${i}].state`) })),
    'checks',
  ),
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
    { ...pr(5, 'fix: five (FAB-5)', []), url: known('https://example.com/" onmouseover="alert(1)', 'url') },
  ]);
  assert.ok(html.includes('<a href="https://example.com/&quot; onmouseover=&quot;alert(1)">'), html);
});

test('a missing value is muted, with a ? button whose name is the reason', () => {
  const html = renderPullRequests([
    {
      ...pr(6, 'fix: six (FAB-6)', [{ name: 'pr-title', state: 'passed' }]),
      title: { known: false, gap: 'unknown', reason: 'Nothing records <b>it</b>: x.json leaves it out.' },
    },
  ]);
  assert.ok(
    html.includes(
      '<span class="gap">unknown' +
        '<button type="button" class="why" aria-expanded="false">' +
        '<span aria-hidden="true">?</span>' +
        '<span class="reason">Nothing records &lt;b&gt;it&lt;/b&gt;: x.json leaves it out.</span>' +
        '</button></span>',
    ),
    html,
  );
});
