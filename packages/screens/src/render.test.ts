import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AgentSession, ConversationEntry, PullRequest } from '@lookout/shared-types';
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

const session = (conversation: ConversationEntry[]): AgentSession => ({
  known: true,
  tool: 'Claude Code',
  version: '9.8.7',
  model: 'claude-test-1',
  startedIn: '/work/sandbox',
  branch: 'fab-6-readme',
  startedAt: '2026-12-01T10:00:00.000Z',
  machine: 'test-mac',
  conversation,
});

test('shows the model, tool and version, and where and on which machine the session started', () => {
  const html = renderPullRequests([{ ...pr(6, 'docs: six (FAB-6)', []), session: session([]) }]);
  for (const part of ['Claude Code', '9.8.7', 'claude-test-1', '/work/sandbox', 'fab-6-readme', 'test-mac']) {
    assert.ok(html.includes(part), `${part} in ${html}`);
  }
});

test('the conversation is collapsed, and each tool call opens to its input and output', () => {
  const html = renderPullRequests([
    {
      ...pr(6, 'docs: six (FAB-6)', []),
      session: session([
        { kind: 'message', role: 'user', text: 'Open a pull request.' },
        { kind: 'tool', name: 'Bash', input: 'gh pr create', output: 'https://example.com/pull/6' },
      ]),
    },
  ]);
  assert.match(html, /<details><summary>Conversation \(2 entries\)<\/summary>/);
  assert.ok(html.includes('Open a pull request.'), html);
  assert.ok(
    html.includes('<details><summary>Bash</summary><pre>gh pr create</pre><pre>https://example.com/pull/6</pre></details>'),
    html,
  );
});

test('escapes markup in the conversation and its tool calls', () => {
  const html = renderPullRequests([
    {
      ...pr(6, 'docs: six (FAB-6)', []),
      session: session([
        { kind: 'message', role: 'assistant', text: '<script>alert(1)</script>' },
        { kind: 'tool', name: '<b>x</b>', input: '<img src=x onerror=alert(1)>', output: '</pre><script>' },
      ]),
    },
  ]);
  assert.ok(!html.includes('<script>') && !html.includes('<img') && !html.includes('<b>x'), html);
  assert.ok(html.includes('&lt;/pre&gt;&lt;script&gt;'), html);
});

test('an unknown session shows unknown and why', () => {
  const html = renderPullRequests([
    { ...pr(6, 'docs: six (FAB-6)', []), session: { known: false, reason: 'No session <here>.' } },
  ]);
  assert.ok(html.includes('Agent: unknown. No session &lt;here&gt;.'), html);
});
