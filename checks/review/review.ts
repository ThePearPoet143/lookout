// The review:ai status: read from the newest AI review comment on a pull request.
// A review comment starts with MARKER and holds a findings table with the columns
// Finding, Verdict and Evidence; each finding's verdict is one of VERDICTS, or
// "Fixed in <commit>" naming a commit on the pull request.
import type { Settings } from '../lib/settings.ts';

export const MARKER = '<!-- review:ai -->';
export const CONTEXT = 'review:ai';
export const VERDICTS = ['By design', 'Noted', 'Not needed yet', 'Wrong'];

// GitHub asks for "a short description"; long lists are cut to this length.
const MAX_DESCRIPTION = 140;
const FIXED_IN = /^Fixed in\s+\[?`?([0-9a-f]{7,40})\b/i;

export type ReviewComment = { authorId: number; body: string; updatedAt: string; url: string };

export type Status = { state: 'pending' | 'success' | 'failure'; description: string; url?: string };

export type ReviewInput = {
  comments: ReviewComment[];
  // GitHub IDs whose review comments count.
  reviewers: number[];
  // When the pull request's head commit was committed.
  headCommittedAt: string;
  // Every commit SHA on the pull request.
  commits: string[];
};

// Only the owner's and the agents' comments count, kept by GitHub ID.
export function reviewers(settings: Settings): number[] {
  return [settings.owner.githubId, ...settings.agents.map((a) => a.githubId)];
}

export function reviewStatus({ comments, reviewers: ids, headCommittedAt, commits }: ReviewInput): Status {
  const newest = comments
    .filter((c) => ids.includes(c.authorId) && c.body.trimStart().startsWith(MARKER))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
  if (!newest) return { state: 'pending', description: 'Waiting for the AI review.' };
  if (Date.parse(newest.updatedAt) < Date.parse(headCommittedAt)) {
    return { state: 'pending', description: 'The AI review is older than the head commit; waiting for a new one.', url: newest.url };
  }

  const rows = findings(newest.body);
  if (!rows) {
    return { state: 'failure', description: 'The AI review has no table with Finding, Verdict and Evidence columns.', url: newest.url };
  }
  const missing: string[] = [];
  const notOnPr: string[] = [];
  for (const { finding, verdict } of rows) {
    const fixedIn = verdict.match(FIXED_IN)?.[1].toLowerCase();
    if (fixedIn) {
      if (!commits.some((sha) => sha.toLowerCase().startsWith(fixedIn))) notOnPr.push(fixedIn);
    } else if (!VERDICTS.some((v) => v.toLowerCase() === verdict.replace(/\.$/, '').toLowerCase())) {
      missing.push(`"${finding}"`);
    }
  }
  const problems = [
    ...(missing.length ? [`No verdict: ${missing.join(', ')}.`] : []),
    ...(notOnPr.length ? [`Fixed in a commit not on the pull request: ${notOnPr.join(', ')}.`] : []),
  ];
  if (problems.length) return { state: 'failure', description: short(problems.join(' ')), url: newest.url };
  return { state: 'success', description: `Every finding has a verdict (${rows.length}).`, url: newest.url };
}

// The findings table's rows, or undefined if the comment has no such table.
export function findings(body: string): { finding: string; verdict: string }[] | undefined {
  const lines = body.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());
  const header = lines.findIndex((l) => {
    const names = cells(l).map((c) => c.toLowerCase());
    return ['finding', 'verdict', 'evidence'].every((n) => names.includes(n));
  });
  if (header < 0 || !/^\|?\s*:?-+/.test(lines[header + 1] ?? '')) return undefined;
  const names = cells(lines[header]).map((c) => c.toLowerCase());
  const at = { finding: names.indexOf('finding'), verdict: names.indexOf('verdict') };
  const rows = [];
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith('|')) break;
    const row = cells(line);
    rows.push({ finding: row[at.finding] ?? '', verdict: row[at.verdict] ?? '' });
  }
  return rows;
}

// A table row's cells, trimmed; an escaped pipe stays in its cell.
function cells(line: string): string[] {
  if (!line.includes('|')) return [];
  return line.replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

function short(text: string): string {
  return text.length <= MAX_DESCRIPTION ? text : `${text.slice(0, MAX_DESCRIPTION - 1)}…`;
}
