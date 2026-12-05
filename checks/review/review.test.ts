import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../lib/fixture.ts';
import { MARKER, reviewers, reviewStatus, type ReviewComment } from './review.ts';

const settings = fakeSettings();
const OWNER = settings.owner.githubId;
const AGENTS = settings.agents[0].githubId;
const SOMEONE_ELSE = 2001;

const HEAD_AT = '2026-12-04T10:00:00Z';
const AFTER_HEAD = '2026-12-04T11:00:00Z';
const BEFORE_HEAD = '2026-12-04T09:00:00Z';
const COMMITS = ['1111111aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'];

function review(rows: string[]): string {
  return [
    MARKER,
    '### AI review',
    '',
    '| Finding | Verdict | Evidence |',
    '| --- | --- | --- |',
    ...rows,
    '',
    'Reviewed by Some Model 1.',
  ].join('\n');
}

function comment(body: string, authorId = AGENTS, updatedAt = AFTER_HEAD): ReviewComment {
  return { authorId, body, updatedAt, url: 'https://example.test/comment' };
}

function status(comments: ReviewComment[]) {
  return reviewStatus({ comments, reviewers: reviewers(settings), headCommittedAt: HEAD_AT, commits: COMMITS });
}

test('a review where every finding has a verdict, and each fix is on the pull request, passes', () => {
  const result = status([comment(review([
    '| The title is too long | Fixed in 1111111 | Shortened it |',
    '| The loop is slow | Fixed in `2222222bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb` | Cached it |',
    '| The name is odd | By design | Matches the API |',
    '| A comment is stale | Noted | Later |',
    '| Add retries | Not needed yet | One caller |',
    '| A null crash | Wrong | It is checked above |',
  ]), OWNER)]);
  assert.equal(result.state, 'success');
});

test('a finding without a verdict fails, naming the finding', () => {
  const result = status([comment(review([
    '| The title is too long | Fixed in 1111111 | Shortened it |',
    '| The loop is slow |  | Not looked at |',
  ]))]);
  assert.equal(result.state, 'failure');
  assert.match(result.description, /The loop is slow/);
});

test('a "Fixed in" commit that is not on the pull request fails, naming the commit', () => {
  const result = status([comment(review([
    '| The title is too long | Fixed in 9999999 | Shortened it |',
  ]))]);
  assert.equal(result.state, 'failure');
  assert.match(result.description, /9999999/);
});

test('no review comment leaves the status pending', () => {
  const result = status([comment('Looks fine to me.')]);
  assert.equal(result.state, 'pending');
});

test('a review older than the head commit leaves the status pending', () => {
  const result = status([comment(review(['| The name is odd | By design | Matches the API |']), AGENTS, BEFORE_HEAD)]);
  assert.equal(result.state, 'pending');
});

test("a review comment from someone else doesn't count", () => {
  const good = review(['| The name is odd | By design | Matches the API |']);
  const bad = review(['| The loop is slow |  |  |']);
  assert.equal(status([comment(good, SOMEONE_ELSE)]).state, 'pending');
  const result = status([
    comment(good, AGENTS, AFTER_HEAD),
    comment(bad, SOMEONE_ELSE, '2026-12-04T12:00:00Z'),
  ]);
  assert.equal(result.state, 'success');
});
