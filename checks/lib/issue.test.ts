import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from './fixture.ts';
import { pullRequestIssue, issueKeyOf, type IssueRecord, type IssueRecords, type IssueTracker } from './issue.ts';

// A tracker double that counts its lookups.
function fakeTracker(issues: Record<string, string>) {
  const tracker = {
    lookups: 0,
    async findIssue(key: string) {
      tracker.lookups++;
      return issues[key] ? { id: issues[key], key } : undefined;
    },
  };
  return tracker satisfies IssueTracker;
}

function memoryRecords(): IssueRecords & { all: Map<number, IssueRecord> } {
  const all = new Map<number, IssueRecord>();
  return { all, async get(id) { return all.get(id); }, async put(r) { all.set(r.pullRequestId, r); } };
}

const settings = fakeSettings('ABC');

test('the key is read from the "Fixes" first line, for the settings key only', () => {
  assert.equal(issueKeyOf({ body: 'Fixes ABC-12\r\n\nWords.', branch: 'other' }, settings), 'ABC-12');
  assert.equal(issueKeyOf({ body: 'Fixes XYZ-12', branch: 'other' }, settings), undefined);
  assert.equal(issueKeyOf({ body: 'Fixes XYZ-12', branch: 'other' }, fakeSettings('XYZ')), 'XYZ-12');
  assert.equal(issueKeyOf({ body: 'Words.\n\nFixes ABC-12', branch: 'other' }, settings), undefined);
  assert.equal(issueKeyOf({ body: 'Fixes ABC-0', branch: 'other' }, settings), undefined);
  assert.equal(issueKeyOf({ body: 'Fixes ABC-012', branch: 'other' }, settings), undefined);
});

test('without a "Fixes" line, the key comes from the branch name', () => {
  assert.equal(issueKeyOf({ body: null, branch: 'someone/abc-45-a-thing' }, settings), 'ABC-45');
  assert.equal(issueKeyOf({ body: 'Words.', branch: 'abc-45' }, settings), 'ABC-45');
  assert.equal(issueKeyOf({ body: 'Fixes ABC-12', branch: 'someone/abc-45-a-thing' }, settings), 'ABC-12');
  assert.equal(issueKeyOf({ body: null, branch: 'someone/xabc-45-a-thing' }, settings), undefined);
  assert.equal(issueKeyOf({ body: null, branch: 'revert-13-some-branch' }, settings), undefined);
});

test("a pull request's issue is looked up once and kept by ID", async () => {
  const tracker = fakeTracker({ 'ABC-12': 'issue-uuid-12' });
  const records = memoryRecords();
  const pr = { id: 555, body: 'Fixes ABC-12', branch: 'someone/a-thing' };

  const first = await pullRequestIssue(pr, settings, tracker, records);
  assert.deepEqual(first, {
    pullRequestId: 555,
    issue: { id: 'issue-uuid-12', key: 'ABC-12', url: 'https://tracker.example/issue/ABC-12' },
  });
  assert.deepEqual([...records.all.keys()], [555]);

  // Asked again, even after the description changes, the kept record answers.
  const again = await pullRequestIssue({ ...pr, body: 'Fixes ABC-99' }, settings, tracker, records);
  assert.deepEqual(again, first);
  assert.equal(tracker.lookups, 1);
});

test('nothing is kept when there is no key or the tracker has no such issue', async () => {
  const tracker = fakeTracker({});
  const records = memoryRecords();
  assert.equal(await pullRequestIssue({ id: 1, body: 'Words.', branch: 'someone/a-thing' }, settings, tracker, records), undefined);
  assert.equal(tracker.lookups, 0);
  assert.equal(await pullRequestIssue({ id: 1, body: 'Fixes ABC-7', branch: 'x' }, settings, tracker, records), undefined);
  assert.equal(tracker.lookups, 1);
  assert.equal(records.all.size, 0);
});
