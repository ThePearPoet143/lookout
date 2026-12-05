import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHECK_NAMES } from '../names.ts';
import { DEFAULT_SIZE, type SizeSettings } from '../lib/repo-settings.ts';
import { countLines, isRelease, labelChanges, sizeOf, sizeVerdict } from './size.ts';

const file = (filename: string, additions: number, deletions = 0) => ({ filename, additions, deletions });
const verdict = (lines: number, options: { settings?: SizeSettings; release?: boolean; exempt?: boolean } = {}) =>
  sizeVerdict({ lines, settings: options.settings ?? DEFAULT_SIZE, release: options.release ?? false, exempt: options.exempt ?? false });

test('each size starts at its number of changed lines', () => {
  const sizes = DEFAULT_SIZE.sizes;
  assert.deepEqual(
    [0, 9, 10, 29, 30, 99, 100, 499, 500, 999, 1000, 5000].map((n) => sizeOf(n, sizes)),
    ['XS', 'XS', 'S', 'S', 'M', 'M', 'L', 'L', 'XL', 'XL', 'XXL', 'XXL'],
  );
});

test("a repo's own sizes change the label", () => {
  const sizes = { small: 0, big: 50 };
  assert.equal(sizeOf(49, sizes), 'small');
  assert.equal(sizeOf(50, sizes), 'big');
});

test('changed lines are added and removed lines, leaving out lockfiles by default', () => {
  const files = [
    file('src/app.ts', 10, 5),
    file('README.md', 3),
    file('pnpm-lock.yaml', 900, 800),
    file('packages/web/pnpm-lock.yaml', 40),
    file('package-lock.json', 70),
    file('yarn.lock', 60),
    file('go.sum', 30),
  ];
  assert.equal(countLines(files, DEFAULT_SIZE.ignored), 18);
});

test("a repo's ignored paths replace the defaults", () => {
  const files = [file('src/app.ts', 5), file('snapshots/a/b.snap', 80), file('pnpm-lock.yaml', 40)];
  assert.equal(countLines(files, ['snapshots/**']), 45);
  assert.equal(countLines(files, ['*.snap']), 45);
  assert.equal(countLines(files, []), 125);
});

test('the verdict labels the size and asks for an AI review from reviewFrom', () => {
  const small = verdict(29);
  assert.deepEqual([small.pass, small.label, small.review], [true, 'size:S', false]);
  const medium = verdict(30);
  assert.deepEqual([medium.pass, medium.label, medium.review], [true, 'size:M', true]);
  assert.match(medium.message, /review needed \(needs-ai-review\)/i);
  assert.equal(verdict(30, { settings: { ...DEFAULT_SIZE, reviewFrom: 'L' } }).review, false);
  assert.equal(verdict(5000, { settings: { ...DEFAULT_SIZE, reviewFrom: null } }).review, false);
});

test('by default no size fails the verdict', () => {
  assert.equal(DEFAULT_SIZE.failFrom, null);
  assert.equal(verdict(5000).pass, true);
});

test('from failFrom the verdict fails, unless the pull request is labelled size-exempt', () => {
  const settings = { ...DEFAULT_SIZE, failFrom: 'XL' };
  assert.equal(verdict(499, { settings }).pass, true);
  const big = verdict(500, { settings });
  assert.deepEqual([big.pass, big.label], [false, 'size:XL']);
  assert.match(big.message, /size-exempt/);
  assert.equal(verdict(1000, { settings }).pass, false);
  assert.equal(verdict(1000, { settings, exempt: true }).pass, true);
  assert.equal(verdict(1000, { settings: { ...DEFAULT_SIZE, failFrom: null } }).pass, true);
});

test('a release pull request, dev into main in the same repo, gets no size verdict', () => {
  const pr = (base: string, head: string, headRepo = 'o/r') => ({
    base: { ref: base, repo: { full_name: 'o/r' } },
    head: { ref: head, repo: { full_name: headRepo } },
  });
  assert.equal(isRelease(pr('main', 'dev')), true);
  assert.equal(isRelease(pr('main', 'feature')), false);
  assert.equal(isRelease(pr('dev', 'feature')), false);
  assert.equal(isRelease(pr('main', 'dev', 'fork/r')), false);

  const release = verdict(5000, { release: true });
  assert.deepEqual([release.pass, release.label, release.review], [true, null, false]);
  assert.match(release.message, /release/i);
});

test('the labels follow the size as the pull request grows and shrinks', () => {
  assert.deepEqual(labelChanges(['bug', 'size:S'], verdict(40)), { add: ['size:M', 'needs-ai-review'], remove: ['size:S'] });
  assert.deepEqual(labelChanges(['size:M', 'needs-ai-review'], verdict(5)), { add: ['size:XS'], remove: ['size:M', 'needs-ai-review'] });
  assert.deepEqual(labelChanges(['size:M', 'needs-ai-review'], verdict(40)), { add: [], remove: [] });
  assert.deepEqual(labelChanges(['size:XS'], verdict(5000, { release: true })), { add: [], remove: [] });
});

test('size is a listed check, and its job may write pull requests to label them', () => {
  assert.ok((CHECK_NAMES as readonly string[]).includes('size'));
  const core = readFileSync(new URL('../../.github/workflows/core.yml', import.meta.url), 'utf8');
  const job = core.match(/^ {2}size:\n((?: {4}.*\n|\s*\n)*)/m)?.[1] ?? '';
  assert.match(job, /^ {4}permissions:\n {6}contents: read\n {6}pull-requests: write\n {4}\S/m);
  assert.match(job, /^ {10}token: \$\{\{ github\.token \}\}$/m);
});
