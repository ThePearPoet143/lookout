// Small helpers for actions that run on node24 with no packages.
import { appendFileSync, readFileSync } from 'node:fs';

export type PullRequest = { number: number; title: string; body: string | null; head: { sha: string } };
// The repository the event occurred in: for a pull request, its own repo, as "owner/name".
export type Repository = { full_name: string };

// GitHub passes each input as INPUT_<NAME>, upper-cased, spaces as underscores.
export function getInput(name: string): string {
  return (process.env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`] ?? '').trim();
}

export function readPullRequest(): PullRequest | undefined {
  return readEvent()?.pull_request;
}

function readEvent(): { pull_request?: PullRequest; repository?: Repository } | undefined {
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path) return undefined;
  return JSON.parse(readFileSync(path, 'utf8'));
}

// Reports problems as error annotations and fails the step if there are any.
// The first problem's first line becomes the step's first-line output, for the report.
export function report(problems: string[]): void {
  for (const problem of problems) console.log(`::error::${escape(problem)}`);
  if (problems.length > 0) {
    process.exitCode = 1;
    setOutput('first-line', problems[0].split(/\r?\n/)[0]);
  } else console.log('Passed.');
}

function setOutput(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${name}=${value}\n`);
}

function escape(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

// Runs a check against the pull request in the event, or notes that there is none.
export function runOnPullRequest(check: (pr: PullRequest, repo: Repository) => string[]): void {
  const event = readEvent();
  if (!event?.pull_request || !event.repository) {
    console.log('::notice::Not a pull request event; nothing to check.');
    return;
  }
  report(check(event.pull_request, event.repository));
}
