// The shapes the server and the screens share. Types only: nothing here runs.

export type CheckState = 'passed' | 'failed' | 'pending' | 'skipped';

export type Check = {
  name: string;
  state: CheckState;
  // Whether the repo's rule set requires this check on the base branch.
  required?: boolean;
  // A failed check's first line of output.
  firstLine?: string;
  // A pending check is either running, or hasn't reported on the head commit.
  pending?: 'running' | 'not-reported';
};

// A review on the pull request, or the AI review posted as a comment marked
// <!-- review:ai -->.
export type Review = {
  author: string;
  state: 'approved' | 'changes-requested' | 'commented';
  kind: 'review' | 'review:ai';
};

export type Merge = {
  by: string;
  autoMerge: boolean;
  // Merged past the rule set by someone allowed to bypass it.
  bypassed: boolean;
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
  // The older sample records have no state, reviews or merge.
  state?: 'open' | 'closed' | 'merged';
  reviews?: Review[];
  merge?: Merge | null;
};
