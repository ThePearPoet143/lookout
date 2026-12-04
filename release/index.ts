import { appendFileSync } from 'node:fs';
import { getInput } from '../checks/lib/action.ts';
import { gitHubApi } from '../checks/lib/github.ts';
import { release } from './release.ts';

const dryRun = getInput('dry-run') !== 'false';
const lines: string[] = [];

try {
  // A real release comes only from main; a dry run may come from any branch.
  if (!dryRun && process.env.GITHUB_REF !== 'refs/heads/main') {
    throw new Error(`A release runs from main, not ${process.env.GITHUB_REF}.`);
  }
  await release({
    repo: process.env.GITHUB_REPOSITORY ?? '',
    tag: getInput('tag'),
    target: process.env.GITHUB_SHA ?? '',
    dryRun,
    api: gitHubApi(getInput('token')),
    log: (line) => {
      console.log(line);
      lines.push(line);
    },
  });
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
} catch (error) {
  console.log(`::error::${(error as Error).message}`);
  process.exitCode = 1;
}
