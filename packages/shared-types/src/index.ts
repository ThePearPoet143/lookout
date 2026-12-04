// The shapes the server and the screens share. Types only: nothing here runs.

export type CheckState = 'passed' | 'failed' | 'pending' | 'skipped';

export type Check = {
  name: string;
  state: CheckState;
};

// GitHub's numeric IDs identify a pull request and its repository; names and
// numbers are labels only.
export type Repo = {
  githubId: number;
  name: string;
};

export type PullRequest = {
  githubId: number;
  repo: Repo;
  number: number;
  title: string;
  url: string;
  checks: Check[];
};
