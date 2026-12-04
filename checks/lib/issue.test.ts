import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from './fixture.ts';
import { pullRequestIssue, issueKeyIn, type IssueRecord, type IssueRecords, type IssueTracker } from './issue.ts';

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

test('the key is read from the end of the title, for the settings key only', () => {
  assert.equal(issueKeyIn('fix: a thing (ABC-12)', settings), 'ABC-12');
  assert.equal(issueKeyIn('fix: a thing (XYZ-12)', settings), undefined);
  assert.equal(issueKeyIn('fix: a thing (XYZ-12)', fakeSettings('XYZ')), 'XYZ-12');
});

test("a pull request's issue is looked up once and kept by ID", async () => {
  const tracker = fakeTracker({ 'ABC-12': 'issue-uuid-12' });
  const records = memoryRecords();
  const pr = { id: 555, title: 'fix: a thing (ABC-12)' };

  const first = await pullRequestIssue(pr, settings, tracker, records);
  assert.deepEqual(first, {
    pullRequestId: 555,
    issue: { id: 'issue-uuid-12', key: 'ABC-12', url: 'https://tracker.example/issue/ABC-12' },
  });
  assert.deepEqual([...records.all.keys()], [555]);

  // Asked again, even after the title changes, the kept record answers.
  const again = await pullRequestIssue({ ...pr, title: 'fix: renamed (ABC-99)' }, settings, tracker, records);
  assert.deepEqual(again, first);
  assert.equal(tracker.lookups, 1);
});

test('nothing is kept when the title has no key or the tracker has no such issue', async () => {
  const tracker = fakeTracker({});
  const records = memoryRecords();
  assert.equal(await pullRequestIssue({ id: 1, title: 'fix: no key' }, settings, tracker, records), undefined);
  assert.equal(tracker.lookups, 0);
  assert.equal(await pullRequestIssue({ id: 1, title: 'fix: gone (ABC-7)' }, settings, tracker, records), undefined);
  assert.equal(tracker.lookups, 1);
  assert.equal(records.all.size, 0);
});
