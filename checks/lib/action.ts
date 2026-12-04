// Small helpers for actions that run on node24 with no packages.
import { readFileSync } from 'node:fs';

export type PullRequest = { title: string; body: string | null };

// GitHub passes each input as INPUT_<NAME>, upper-cased, spaces as underscores.
export function getInput(name: string): string {
  return (process.env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`] ?? '').trim();
}

export function readPullRequest(): PullRequest | undefined {
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path) return undefined;
  const event = JSON.parse(readFileSync(path, 'utf8'));
  return event.pull_request;
}

// Reports problems as error annotations and fails the step if there are any.
export function report(problems: string[]): void {
  for (const problem of problems) console.log(`::error::${escape(problem)}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log('Passed.');
}

function escape(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

// Runs a check against the pull request in the event, or notes that there is none.
export function runOnPullRequest(check: (pr: PullRequest) => string[]): void {
  const pr = readPullRequest();
  if (!pr) {
    console.log('::notice::Not a pull request event; nothing to check.');
    return;
  }
  report(check(pr));
}
