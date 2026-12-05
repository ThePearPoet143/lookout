import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PullRequest } from '@lookout/shared-types';
import { claudeCodeReader } from './claude-code.ts';
import { findSession } from './reader.ts';

// Small synthetic session files, written fresh for each test. Nothing here
// comes from a real session.

const pr = (number: number): PullRequest => ({
  githubId: 9000 + number,
  repo: { githubId: 1004, name: 'ThePearPoet143/ci-sandbox' },
  number,
  title: `docs: a line (FAB-${number})`,
  url: `https://github.com/ThePearPoet143/ci-sandbox/pull/${number}`,
  checks: [],
});

// Fake secrets in the shapes of real ones, built at run time from repeated
// parts, so no secret scanner mistakes this file for a leak.
const fill = (part: string, times: number) => part.repeat(times);
const fake = {
  github: ['ghp', fill('Fake0', 8)].join('_'),
  anthropic: ['sk', 'ant', fill('fake1', 6)].join('-'),
  linear: ['lin', 'api', fill('Fake2', 6)].join('_'),
  bearer: ['Bearer', fill('fake3', 6)].join(' '),
};

const base = {
  sessionId: 's-1',
  version: '9.8.7',
  cwd: '/work/sandbox',
  gitBranch: 'fab-7-readme',
  entrypoint: 'cli',
  isSidechain: false,
};

function sessionLines(prNumber: number): object[] {
  const url = pr(prNumber).url;
  return [
    { ...base, type: 'user', timestamp: '2026-12-01T10:00:00.000Z', uuid: 'u1', message: { role: 'user', content: 'Add a README line and open a pull request.' } },
    { ...base, type: 'assistant', timestamp: '2026-12-01T10:00:01.000Z', uuid: 'a1', message: { role: 'assistant', model: 'claude-test-1', content: [{ type: 'thinking', thinking: 'private reasoning' }] } },
    { ...base, type: 'assistant', timestamp: '2026-12-01T10:00:02.000Z', uuid: 'a2', message: { role: 'assistant', model: 'claude-test-1', content: [{ type: 'text', text: 'Opening it now.' }] } },
    { ...base, type: 'assistant', timestamp: '2026-12-01T10:00:03.000Z', uuid: 'a3', message: { role: 'assistant', model: 'claude-test-1', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: `GH_TOKEN=${fake.github} gh pr create --title "docs: a line"` } }] } },
    { ...base, type: 'user', timestamp: '2026-12-01T10:00:04.000Z', uuid: 'u2', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: `${url}\n` }] } },
    { ...base, type: 'pr-link', prNumber, prUrl: url, prRepository: 'ThePearPoet143/ci-sandbox' },
    { ...base, type: 'assistant', timestamp: '2026-12-01T10:00:05.000Z', uuid: 'a4', message: { role: 'assistant', model: 'claude-test-1', content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'cat .env' } }] } },
    { ...base, type: 'user', timestamp: '2026-12-01T10:00:06.000Z', uuid: 'u3', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', content: [{ type: 'text', text: `ANTHROPIC_API_KEY=${fake.anthropic}\nLINEAR=${fake.linear}\nAuthorization: ${fake.bearer}` }] }] } },
    { ...base, type: 'assistant', timestamp: '2026-12-01T10:00:07.000Z', uuid: 'a5', message: { role: 'assistant', model: 'claude-test-1', content: [{ type: 'text', text: `Done: ${url}` }] } },
  ];
}

// A session that only talks about the pull request: it links it and quotes
// its URL, but never ran `gh pr create` for it.
function bystanderLines(prNumber: number): object[] {
  const url = pr(prNumber).url;
  return [
    { ...base, sessionId: 's-2', type: 'user', timestamp: '2026-12-02T10:00:00.000Z', uuid: 'b1', message: { role: 'user', content: `Check ${url}` } },
    { ...base, sessionId: 's-2', type: 'pr-link', prNumber, prUrl: url, prRepository: 'ThePearPoet143/ci-sandbox' },
    { ...base, sessionId: 's-2', type: 'assistant', timestamp: '2026-12-02T10:00:01.000Z', uuid: 'b2', message: { role: 'assistant', model: 'claude-other-2', content: [{ type: 'tool_use', id: 'x1', name: 'Bash', input: { command: `gh pr view ${url}` } }] } },
    { ...base, sessionId: 's-2', type: 'user', timestamp: '2026-12-02T10:00:02.000Z', uuid: 'b3', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x1', content: `${url}\n` }] } },
  ];
}

function projects(files: Record<string, object[]>): string {
  const root = mkdtempSync(join(tmpdir(), 'lookout-sessions-'));
  for (const [path, lines] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  }
  return root;
}

test('finds the session that opened the pull request, with model, tool, version, start and machine', () => {
  const root = projects({
    '-work-other/s-2.jsonl': bystanderLines(7),
    '-work-sandbox/s-1.jsonl': sessionLines(7),
  });
  const session = claudeCodeReader({ root, machine: 'test-mac' }).find(pr(7));
  assert.ok(session?.known, 'found');
  assert.equal(session.tool, 'Claude Code');
  assert.equal(session.version, '9.8.7');
  assert.equal(session.model, 'claude-test-1');
  assert.equal(session.startedIn, '/work/sandbox');
  assert.equal(session.branch, 'fab-7-readme');
  assert.equal(session.startedAt, '2026-12-01T10:00:00.000Z');
  assert.equal(session.machine, 'test-mac');
});

test('each tool call carries its recorded input and output', () => {
  const root = projects({ '-work-sandbox/s-1.jsonl': sessionLines(7) });
  const session = claudeCodeReader({ root, machine: 'test-mac' }).find(pr(7));
  assert.ok(session?.known);
  const calls = session.conversation.filter((e) => e.kind === 'tool');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].name, 'Bash');
  assert.match(calls[0].input, /gh pr create --title/);
  assert.equal(calls[0].output.trim(), pr(7).url);
  assert.match(calls[1].input, /cat \.env/);
  const messages = session.conversation.filter((e) => e.kind === 'message');
  assert.deepEqual(
    messages.map((m) => [m.role, m.text]),
    [
      ['user', 'Add a README line and open a pull request.'],
      ['assistant', 'Opening it now.'],
      ['assistant', `Done: ${pr(7).url}`],
    ],
  );
});

test('hides tokens, keys and Authorization headers before anything leaves the reader', () => {
  const root = projects({ '-work-sandbox/s-1.jsonl': sessionLines(7) });
  const session = claudeCodeReader({ root, machine: 'test-mac' }).find(pr(7));
  assert.ok(session?.known);
  const all = JSON.stringify(session);
  for (const [kind, secret] of Object.entries(fake)) {
    assert.ok(!all.includes(secret), `the ${kind} secret is hidden`);
  }
  assert.ok(!all.includes(fill('fake3', 6)), 'the bearer token is hidden');
  assert.match(all, /\[hidden\]/);
});

test('a session that only mentions or links the pull request is not the one that ran it', () => {
  const root = projects({ '-work-other/s-2.jsonl': bystanderLines(7) });
  assert.equal(claudeCodeReader({ root, machine: 'test-mac' }).find(pr(7)), undefined);
});

test('a pull request no reader can match shows unknown, with the reason', () => {
  const root = projects({ '-work-sandbox/s-1.jsonl': sessionLines(7) });
  const session = findSession(pr(8), [claudeCodeReader({ root, machine: 'test-mac' })]);
  assert.equal(session.known, false);
  assert.match(session.reason, /no Claude Code session on this machine opened this pull request/i);
});
