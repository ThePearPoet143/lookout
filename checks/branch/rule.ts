import type { Settings } from '../lib/settings.ts';

// A commit of the pull request. mergesBase: a merge commit whose other parents
// are all on the base branch, as when dev is merged in to bring a branch up to date.
export type Commit = { sha: string; subject: string; mergesBase: boolean };

export const TARGET = 'dev';
export const RELEASE = { base: 'main', head: 'dev' };
export const MAX_SUBJECT = 72;

// The pull request targets dev, or is a release (dev into main). Each commit's
// subject starts with the issue key the branch name holds, like "ABC-12: ",
// and is at most 72 characters. Merges of the base branch are skipped; a
// release carries many issues' commits, so only its target is checked.
export function checkBranch(pr: { base: string; head: string }, commits: Commit[], settings: Settings): string[] {
  const key = settings.tracker.team.key;
  if (pr.base === RELEASE.base && pr.head === RELEASE.head) return [];
  const problems: string[] = [];
  if (pr.base !== TARGET) {
    problems.push(`The pull request targets ${pr.base}; it must target ${TARGET}. Only a release pull request, ${RELEASE.head} into ${RELEASE.base}, may target ${RELEASE.base}.`);
  }
  const branchKey = pr.head.match(new RegExp(`(?:^|[^A-Za-z0-9])(${key}-\\d+)(?![0-9])`, 'i'))?.[1].toUpperCase();
  if (!branchKey) {
    problems.push(`The branch name "${pr.head}" must hold the issue key, like ${key.toLowerCase()}-12-what-it-does.`);
  }
  for (const commit of commits) {
    if (commit.mergesBase) continue;
    const name = `Commit ${commit.sha.slice(0, 7)} "${commit.subject}"`;
    const subjectKey = commit.subject.match(new RegExp(`^(${key}-\\d+): \\S`))?.[1];
    if (!subjectKey) problems.push(`${name} must start with the issue key, like "${key}-12: ".`);
    else if (branchKey && subjectKey !== branchKey) problems.push(`${name} names ${subjectKey}; the branch names ${branchKey}.`);
    if (commit.subject.length > MAX_SUBJECT) {
      problems.push(`${name} is ${commit.subject.length} characters; the most is ${MAX_SUBJECT}.`);
    }
  }
  return problems;
}
