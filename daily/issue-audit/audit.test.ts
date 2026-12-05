import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSettings } from '../../checks/lib/fixture.ts';
import type { OpenIssues, TrackedIssue } from '../../checks/lib/issue.ts';
import { issueProblems, runAudit } from './audit.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
const issue = (key: string, title: string, description: string): TrackedIssue => ({ id: `id-${key}`, key, title, description });

// A tracker double: the open issues of each team, by the team's ID.
function fakeTracker(teams: Record<string, TrackedIssue[]>): OpenIssues & { asked: string[] } {
  const asked: string[] = [];
  return { asked, async openIssues(teamId) { asked.push(teamId); return teams[teamId] ?? []; } };
}

const settings = fakeSettings('ABC');

test('an issue within its limits has no problems', () => {
  assert.deepEqual(issueProblems(issue('ABC-1', 'A short title', `${words(70)}\n\nDone when: it works.`)), []);
});

test('a long title, a long body and a missing Done when each show up, by key', () => {
  assert.deepEqual(issueProblems(issue('ABC-2', 'x'.repeat(61), words(81))), [
    'ABC-2: the title is 61 characters; the most is 60.',
    'ABC-2: the body is 81 words; the most is 80.',
    'ABC-2: the body has no "Done when:" line.',
  ]);
});

test('the agent notes section does not count toward the body', () => {
  const body = `${words(70)}\n\nDone when: it works.\n\n+++ Agent notes\n\n${words(200)}\n\n+++\n`;
  assert.deepEqual(issueProblems(issue('ABC-3', 'Fine', body)), []);
});

test("a planted audit finding shows up, and the log names keys, never titles", async () => {
  const secretTitle = 'A private title that must not reach the log, padded past sixty characters';
  const tracker = fakeTracker({
    'team-1': [issue('ABC-4', secretTitle, 'Done when: done.'), issue('ABC-5', 'Fine', 'Done when: done.')],
  });
  const result = await runAudit(settings, tracker);
  assert.deepEqual(tracker.asked, ['team-1']);
  assert.equal(result.skipped, undefined);
  assert.deepEqual(result.problems, ['ABC-4: the title is 73 characters; the most is 60.']);
  const log = [...result.log, ...result.problems].join('\n');
  assert.match(log, /ABC-4/);
  assert.match(log, /ABC-5/);
  assert.ok(!log.includes(secretTitle), 'the log has no titles');
});

test('with no tracker connected, the audit is skipped and says so', async () => {
  const result = await runAudit(settings, undefined);
  assert.deepEqual(result.problems, []);
  assert.match(result.skipped ?? '', /^Issue audit skipped: no tracker is connected to lookout/);
});
