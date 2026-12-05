import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Field, PullRequestView } from '@lookout/shared-types';
import { createApp } from './app.ts';

const known = <T>(value: T, field: string): Field<T> => ({
  known: true,
  value,
  source: { kind: 'saved-record', file: 'ci-sandbox-7.json', field },
});

const prs: PullRequestView[] = [
  {
    githubId: known(7007, 'githubId'),
    repo: { githubId: known(1004, 'repo.githubId'), name: known('ThePearPoet143/ci-sandbox', 'repo.name') },
    number: known(7, 'number'),
    title: known('feat: a thing (FAB-7)', 'title'),
    url: known('https://github.com/ThePearPoet143/ci-sandbox/pull/7', 'url'),
    checks: known([{ name: known('pr-title', 'checks[0].name'), state: known('passed' as const, 'checks[0].state') }], 'checks'),
  },
];

async function get(path: string): Promise<Response> {
  const server = createApp(prs).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    return await fetch(`http://127.0.0.1:${port}${path}`);
  } finally {
    server.close();
  }
}

test('GET /api/pull-requests returns the pull requests as JSON', async () => {
  const res = await get('/api/pull-requests');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /^application\/json/);
  assert.deepEqual(await res.json(), prs);
});

