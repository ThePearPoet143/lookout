// Finds a pull request's issue once and keeps it by ID. Works with any tracker:
// the tracker and the store are passed in.
import type { Settings } from './settings.ts';
import { issueLink } from './settings.ts';

export type Issue = { id: string; key: string; url: string };
export type IssueRecord = { pullRequestId: number; issue: Issue };

// A tracker answers one question: which issue has this key?
export interface IssueTracker {
  findIssue(key: string): Promise<{ id: string; key: string } | undefined>;
}

// Records kept by the pull request's GitHub ID.
export interface IssueRecords {
  get(pullRequestId: number): Promise<IssueRecord | undefined>;
  put(record: IssueRecord): Promise<void>;
}

// The key on a description's "Fixes ABC-N" first line, for the settings' key.
// N is a number from 1, so the template's unfilled "Fixes ABC-0" names no issue.
export function fixesKey(body: string | null, settings: Settings): string | undefined {
  const key = settings.tracker.team.key;
  const first = (body ?? '').replace(/\r\n/g, '\n').trimStart().split('\n')[0].trim();
  return first.match(new RegExp(`^Fixes (${key}-[1-9]\\d*)$`))?.[1];
}

// The pull request's issue key: the "Fixes" line, or else the branch name, like
// "someone/abc-45-a-thing".
export function issueKeyOf(pr: { body: string | null; branch: string }, settings: Settings): string | undefined {
  const key = settings.tracker.team.key;
  const fromBranch = pr.branch.match(new RegExp(`(?:^|/)${key}-(\\d+)(?=$|[-/])`, 'i'));
  return fixesKey(pr.body, settings) ?? (fromBranch ? `${key}-${fromBranch[1]}` : undefined);
}

// The kept record if there is one; otherwise asks the tracker once and keeps the answer.
export async function pullRequestIssue(
  pr: { id: number; body: string | null; branch: string },
  settings: Settings,
  tracker: IssueTracker,
  records: IssueRecords,
): Promise<IssueRecord | undefined> {
  const kept = await records.get(pr.id);
  if (kept) return kept;
  const key = issueKeyOf(pr, settings);
  if (!key) return undefined;
  const found = await tracker.findIssue(key);
  if (!found) return undefined;
  const record = { pullRequestId: pr.id, issue: { id: found.id, key: found.key, url: issueLink(settings, found.key) } };
  await records.put(record);
  return record;
}

// An open issue as the daily audit reads it.
export type TrackedIssue = { id: string; key: string; title: string; description: string };

// A connected tracker lists a team's open issues, by the team's tracker ID.
export interface OpenIssues {
  openIssues(teamId: string): Promise<TrackedIssue[]>;
}
