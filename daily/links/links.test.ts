import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkLinks, linksIn, type FetchLink } from './links.ts';

// A folder of files, from paths to their text.
function plant(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'lookout-links-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

// A web double: these URLs load, every other one is a 404. It counts its fetches.
function fakeWeb(live: string[]) {
  const web = {
    fetches: [] as string[],
    fetch: (async (url) => {
      web.fetches.push(url);
      return live.includes(url) ? undefined : 'HTTP 404';
    }) as FetchLink,
  };
  return web;
}

test('links come from Markdown links and source-link comments', () => {
  const md = '# Title\n\nSee [the rules](docs/rules.md#why) and [a site](https://site.example/a).\n\n```\n[not](a-link.md)\n```\n';
  assert.deepEqual(linksIn(md, 'README.md').map((l) => [l.line, l.target]), [
    [3, 'docs/rules.md#why'],
    [3, 'https://site.example/a'],
  ]);
  const ts = '// https://site.example/docs\nconst url = `https://site.example/${x}`;\n';
  assert.deepEqual(linksIn(ts, 'a.ts').map((l) => [l.line, l.target]), [[1, 'https://site.example/docs']]);
  const yml = '  # https://site.example/yml\nrun: echo https://site.example/no\n';
  assert.deepEqual(linksIn(yml, 'a.yml').map((l) => [l.line, l.target]), [[1, 'https://site.example/yml']]);
});

test('a planted broken link shows up, by file and line', async () => {
  const root = plant({
    'README.md': '[ok](docs/here.md)\n[gone](docs/gone.md)\n[live](https://site.example/live)\n',
    'docs/here.md': 'Back to [the readme](../README.md).\n',
    'checks/a.ts': '// https://site.example/dead\n',
    'node_modules/x/README.md': '[skipped](nowhere.md)\n',
  });
  const web = fakeWeb(['https://site.example/live']);
  const result = await checkLinks(root, web.fetch);
  assert.deepEqual(result.problems, [
    'checks/a.ts:1: https://site.example/dead: HTTP 404',
    'README.md:2: docs/gone.md: no such file',
  ]);
  assert.equal(result.read, 5);
});

test('each web link is fetched once, however often it appears', async () => {
  const root = plant({ 'a.md': '[x](https://site.example/x)\n', 'b.md': '[x](https://site.example/x)\n' });
  const web = fakeWeb(['https://site.example/x']);
  assert.deepEqual((await checkLinks(root, web.fetch)).problems, []);
  assert.deepEqual(web.fetches, ['https://site.example/x']);
});

test("lookout's own links point at files that exist", async () => {
  const root = new URL('../../', import.meta.url).pathname;
  const result = await checkLinks(root, async () => undefined);
  assert.ok(result.read > 0, 'the check reads links');
  assert.deepEqual(result.problems, []);
});
