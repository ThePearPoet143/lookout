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

// What the server sends: every field is a value with its source, or a gap with
// its kind and reason. Nothing is filled in by guessing.

// Where a value was read. Saved records are the only source until lookout reads GitHub.
export type Source = {
  kind: 'saved-record';
  file: string;
  // The field's path in the record: title, repo.name, checks[0].state, …
  field: string;
};

// unknown: nothing records it. not-yet: it will be recorded. none: recorded as zero.
export type GapKind = 'unknown' | 'not-yet' | 'none';

export type Field<T> =
  | { known: true; value: T; source: Source }
  | { known: false; gap: GapKind; reason: string };

export type CheckView = {
  name: Field<string>;
  state: Field<CheckState>;
};

export type PullRequestView = {
  githubId: Field<number>;
  repo: { githubId: Field<number>; name: Field<string> };
  number: Field<number>;
  title: Field<string>;
  url: Field<string>;
  checks: Field<CheckView[]>;
};
