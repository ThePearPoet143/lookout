// The shapes the server and the screens share. Types only: nothing here runs.

export type CheckState = 'passed' | 'failed' | 'pending' | 'skipped';

export type Check = {
  name: string;
  state: CheckState;
};

export type PullRequest = {
  repo: string;
  number: number;
  title: string;
  url: string;
  checks: Check[];
};
