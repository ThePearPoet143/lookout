import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getInput, readPullRequest, report, type PullRequest } from '../lib/action.ts';
import { checkTestChanges, countLines, parseDiff } from './rule.ts';

const pr = readPullRequest() as (PullRequest & { base: { sha: string } }) | undefined;
if (!pr) {
  console.log('::notice::Not a pull request event; nothing to check.');
} else {
  const repo = resolve(getInput('path') || '.');
  // base...head: what the pull request changes since it left its base branch.
  const diff = execFileSync(
    'git',
    ['-C', repo, '-c', 'core.quotePath=false', 'diff', '--unified=0', '--find-renames', `${pr.base.sha}...${pr.head.sha}`],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  const files = parseDiff(diff);
  const { test, code } = countLines(files);
  const counts = `This pull request changes ${test} test lines and ${code} code lines.`;
  console.log(`::notice::${counts}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${counts}\n`);
  report(checkTestChanges(files, pr.body));
}
