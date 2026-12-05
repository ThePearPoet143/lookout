import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Field } from '@lookout/shared-types';
import { readRecordFiles } from './records.ts';
import { toView } from './fields.ts';

// Every Field in a view, with its path: title, repo.name, checks[0].state, …
function fields(value: unknown, path = ''): [string, Field<unknown>][] {
  if (value && typeof value === 'object' && 'known' in value) {
    const field = value as Field<unknown>;
    const inner = field.known && Array.isArray(field.value) ? field.value : [];
    return [[path, field], ...inner.flatMap((item, i) => fields(item, `${path}[${i}]`))];
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, v]) => fields(v, path ? `${path}.${key}` : key));
  }
  return [];
}

test('every field of every saved record lists its source', () => {
  const records = readRecordFiles(new URL('../records/', import.meta.url));
  assert.ok(records.length > 0);
  for (const { file, record } of records) {
    const found = fields(toView(file, record));
    assert.deepEqual(
      found.map(([path]) => path).filter((path) => !path.includes('[')),
      ['githubId', 'repo.githubId', 'repo.name', 'number', 'title', 'url', 'checks'],
    );
    for (const [path, field] of found) {
      assert.ok(field.known, `${file} ${path} is known`);
      assert.deepEqual(field.source, { kind: 'saved-record', file, field: path });
    }
  }
});

const full = () => ({
  githubId: 7007,
  repo: { githubId: 1004, name: 'ThePearPoet143/ci-sandbox' },
  number: 7,
  title: 'feat: a thing (FAB-N)',
  url: 'https://github.com/ThePearPoet143/ci-sandbox/pull/7',
  checks: [{ name: 'pr-title', state: 'passed' }],
});

const REMOVED: [string, (r: ReturnType<typeof full>) => void, string][] = [
  ['githubId', (r) => delete (r as Partial<typeof r>).githubId, "this pull request's GitHub ID"],
  ['repo.githubId', (r) => delete (r.repo as Partial<typeof r.repo>).githubId, "the repository's GitHub ID"],
  ['repo.name', (r) => delete (r.repo as Partial<typeof r.repo>).name, "the repository's name"],
  ['number', (r) => delete (r as Partial<typeof r>).number, "this pull request's number"],
  ['title', (r) => delete (r as Partial<typeof r>).title, "this pull request's title"],
  ['url', (r) => delete (r as Partial<typeof r>).url, "this pull request's link"],
  ['checks', (r) => delete (r as Partial<typeof r>).checks, "this pull request's checks"],
  ['checks[0].name', (r) => delete (r.checks[0] as Partial<(typeof r.checks)[0]>).name, "this check's name"],
  ['checks[0].state', (r) => delete (r.checks[0] as Partial<(typeof r.checks)[0]>).state, "this check's state"],
];

for (const [path, remove, what] of REMOVED) {
  test(`a record without ${path} shows it as unknown, and why`, () => {
    const record = full();
    remove(record);
    const found = new Map(fields(toView('test-7.json', record)));
    assert.deepEqual(found.get(path), {
      known: false,
      gap: 'unknown',
      reason: `Nothing records ${what}: test-7.json leaves it out.`,
    });
    for (const [other, field] of found) {
      if (other !== path) assert.ok(field.known, `${other} is still known`);
    }
  });
}
