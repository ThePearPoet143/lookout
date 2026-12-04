import { test } from 'node:test';
import assert from 'node:assert/strict';
import { release, type Api } from './release.ts';

const repo = 'some-owner/some-repo';
const target = 'abc1234';
const notes = "## What's Changed\n* a change by someone";

// A fake GitHub API: records each call; the tag is new unless `existing` says so.
function fakeApi(existing = false): { api: Api; calls: { method: string; path: string; body?: any }[] } {
  const calls: { method: string; path: string; body?: any }[] = [];
  const api: Api = async (method, path, body) => {
    calls.push({ method, path, body });
    if (path.includes('/git/ref/tags/')) return existing ? { status: 200, data: {} } : { status: 404, data: {} };
    if (path.endsWith('/releases/generate-notes')) return { status: 200, data: { name: 'v1.2.3', body: notes } };
    if (path.endsWith('/releases')) return { status: 201, data: { html_url: 'https://example.test/r/1' } };
    return { status: 500, data: {} };
  };
  return { api, calls };
}

test('a test release shows the tag and the notes it would write, and writes nothing', async () => {
  const { api, calls } = fakeApi();
  const lines: string[] = [];
  const result = await release({ repo, tag: 'v1.2.3', target, dryRun: true, api, log: (l) => lines.push(l) });
  const out = lines.join('\n');

  assert.deepEqual(result, { tag: 'v1.2.3', target, name: 'v1.2.3', notes });
  assert.match(out, /dry run/i);
  assert.match(out, /would tag v1\.2\.3 at abc1234/i);
  assert.ok(out.includes(notes), 'prints the notes');
  assert.deepEqual(calls.filter((c) => c.path.endsWith('/releases')), [], 'creates no release');
  const asked = calls.find((c) => c.path === `/repos/${repo}/releases/generate-notes`);
  assert.deepEqual(asked?.body, { tag_name: 'v1.2.3', target_commitish: target });
});

test('a release tags the commit and writes its notes', async () => {
  const { api, calls } = fakeApi();
  await release({ repo, tag: 'v1.2.3', target, dryRun: false, api, log: () => {} });
  const created = calls.filter((c) => c.method === 'POST' && c.path === `/repos/${repo}/releases`);
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].body, { tag_name: 'v1.2.3', target_commitish: target, name: 'v1.2.3', body: notes });
});

test('a bad tag or one that exists stops the release before it writes', async () => {
  for (const tag of ['1.2.3', 'v1.2', 'v1.2.3-rc', 'latest']) {
    const { api, calls } = fakeApi();
    await assert.rejects(release({ repo, tag, target, dryRun: false, api, log: () => {} }), /vX\.Y\.Z/);
    assert.deepEqual(calls, []);
  }
  const { api, calls } = fakeApi(true);
  await assert.rejects(release({ repo, tag: 'v1.2.3', target, dryRun: false, api, log: () => {} }), /already exists/);
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
});
