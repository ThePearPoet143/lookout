import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fakeSettings } from './fixture.ts';
import { issueLink, loadSettings, parseSettings, SETTINGS_URL, type Settings } from './settings.ts';
import { checkBody } from '../pr-body/rule.ts';

const root = new URL('../../', import.meta.url);

test('settings.json loads and has every field', () => {
  assert.doesNotThrow(() => loadSettings());
});

test('a bad field is named', () => {
  const bad = (change: (s: Settings) => void) => {
    const s = fakeSettings();
    change(s);
    return () => parseSettings(s);
  };
  assert.throws(bad((s) => { s.owner.githubId = 0; }), /owner\.githubId/);
  assert.throws(bad((s) => { s.agents = []; }), /agents/);
  assert.throws(bad((s) => { s.agents[0].appId = 1.5; }), /agents\[0\]\.appId/);
  assert.throws(bad((s) => { s.tracker.team.key = 'abc'; }), /tracker\.team\.key/);
  assert.throws(bad((s) => { s.tracker.issueLink = 'https://tracker.example/issue'; }), /tracker\.issueLink/);
  assert.throws(bad((s) => { s.repos[0].name = 'no-owner'; }), /repos\[0\]\.name/);
  assert.throws(bad((s) => { s.repos[0].ownChecks = []; }), /repos\[0\]\.ownChecks/);
  assert.throws(bad((s) => { s.repos[0].ownChecks = ['']; }), /repos\[0\]\.ownChecks/);
});

test('the issue link comes from the template', () => {
  assert.equal(issueLink(fakeSettings(), 'ABC-12'), 'https://tracker.example/issue/ABC-12');
});

test('a changed issue key in the settings file changes what checks expect', () => {
  const real = JSON.parse(readFileSync(SETTINGS_URL, 'utf8'));
  real.tracker.team.key = 'ZZZ';
  const file = join(mkdtempSync(join(tmpdir(), 'lookout-')), 'settings.json');
  writeFileSync(file, JSON.stringify(real));
  const changed = loadSettings(pathToFileURL(file));
  const fixes = (key: string) => checkBody(`Fixes ${key}-1`, changed).filter((p) => p.includes('"Fixes'));
  assert.deepEqual(fixes('ZZZ'), []);
  assert.equal(fixes(loadSettings().tracker.team.key).length, 1);
});

// Every org value in the settings: IDs, logins, names, keys, the tracker and its link.
function orgValues(s: Settings): string[] {
  const linkBase = s.tracker.issueLink.slice(0, s.tracker.issueLink.indexOf('{key}')).replace(/^https:\/\//, '');
  return [
    s.owner.githubId, s.owner.login,
    ...s.agents.flatMap((a) => [a.githubId, a.appId, a.login, a.login.replace(/\[bot\]$/, '')]),
    s.tracker.name, s.tracker.team.id, s.tracker.team.key, linkBase,
    ...s.repos.flatMap((r) => [r.githubId, r.name]),
  ].map(String);
}

// The org values a text names, as whole words, ignoring case.
function namedIn(text: string, s: Settings): string[] {
  return orgValues(s).filter((value) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    return new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`, 'i').test(text);
  });
}

test('the scan finds an org value named in code', () => {
  const s = fakeSettings('ABC');
  assert.deepEqual(namedIn("const key = 'ABC';", s), ['ABC']);
  assert.deepEqual(namedIn('uses: some-owner/some-repo/x.yml', s), ['some-owner', 'some-owner/some-repo']);
  assert.deepEqual(namedIn('if (id === 1004) {}', s), ['1004']);
  assert.deepEqual(namedIn('const key = "ABCD"; const n = 10045;', s), []);
});

test('no code names an org value; it reads them from settings.json', () => {
  const settings = loadSettings();
  const files = ['package.json', ...['checks', 'daily', 'rulesets', 'release', '.github'].flatMap((dir) =>
    readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|ya?ml|json)$/.test(f))
      .map((f) => `${dir}/${f}`))];
  assert.ok(files.length > 5, 'the scan reads the code');
  const named = files
    .map((file) => ({ file, values: namedIn(readFileSync(new URL(file, root), 'utf8'), settings) }))
    .filter((f) => f.values.length > 0);
  assert.deepEqual(named, [], 'move these values into settings.json');
});
