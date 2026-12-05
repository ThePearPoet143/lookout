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

// The issue key a title ends with, like "(ABC-12)", for the settings' key.
export function issueKeyIn(title: string, settings: Settings): string | undefined {
  const key = settings.tracker.team.key;
  return title.match(new RegExp(`\\((${key}-\\d+)\\)$`))?.[1];
}

// The kept record if there is one; otherwise asks the tracker once and keeps the answer.
export async function pullRequestIssue(
  pr: { id: number; title: string },
  settings: Settings,
  tracker: IssueTracker,
  records: IssueRecords,
): Promise<IssueRecord | undefined> {
  const kept = await records.get(pr.id);
  if (kept) return kept;
  const key = issueKeyIn(pr.title, settings);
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
