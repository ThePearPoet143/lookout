// Checks every open issue in the tracker against the issue rules: a title of at
// most 60 characters, a body of at most 80 words and a "Done when:" line. The log
// names issues by key only; titles can hold private text.
import type { OpenIssues, TrackedIssue } from '../../checks/lib/issue.ts';
import type { Settings } from '../../checks/lib/settings.ts';

const MAX_TITLE = 60;
const MAX_WORDS = 80;

// The body without its "+++ Agent notes" section, closed or running to the end.
function bodyOf(description: string): string {
  return description
    .replace(/^(\+\+\+|>>>) *Agent notes[\s\S]*?^\1 *$/gm, '')
    .replace(/^(\+\+\+|>>>) *Agent notes[\s\S]*$/m, '')
    .trim();
}

export function issueProblems(issue: TrackedIssue): string[] {
  const problems: string[] = [];
  const title = [...issue.title].length;
  if (title > MAX_TITLE) problems.push(`the title is ${title} characters; the most is ${MAX_TITLE}.`);
  const body = bodyOf(issue.description);
  const words = body.split(/\s+/).filter(Boolean).length;
  if (words > MAX_WORDS) problems.push(`the body is ${words} words; the most is ${MAX_WORDS}.`);
  if (!/^\s*\**Done when\**:/im.test(body)) problems.push('the body has no "Done when:" line.');
  return problems.map((p) => `${issue.key}: ${p}`);
}

export type AuditResult = { skipped?: string; log: string[]; problems: string[] };

// Reads the team's open issues from the connected tracker, if there is one.
export async function runAudit(settings: Settings, tracker: OpenIssues | undefined): Promise<AuditResult> {
  if (!tracker) {
    return {
      skipped: `Issue audit skipped: no tracker is connected to lookout, so no ${settings.tracker.name} issues were read.`,
      log: [],
      problems: [],
    };
  }
  const issues = await tracker.openIssues(settings.tracker.team.id);
  const log = issues.map((i) => `Read ${i.key}`);
  log.push(`Issue audit: ${issues.length} open ${settings.tracker.team.key} issues read.`);
  return { log, problems: issues.flatMap(issueProblems) };
}
