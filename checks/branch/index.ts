import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { getInput, readPullRequest, report } from '../lib/action.ts';
import { loadSettings } from '../lib/settings.ts';
import { readCommits } from './commits.ts';
import { checkBranch } from './rule.ts';

type Refs = { base: { ref: string; sha: string }; head: { ref: string; sha: string } };
const pr = readPullRequest() as unknown as Refs | undefined;
if (!pr) {
  console.log('::notice::Not a pull request event; nothing to check.');
} else {
  const repo = resolve(getInput('path') || '.');
  // The base branch as fetched now, so a merge of a newer dev still counts as
  // bringing the base in; the event's base commit if the branch isn't there.
  const branch = `refs/remotes/origin/${pr.base.ref}`;
  let base = pr.base.sha;
  try {
    execFileSync('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', branch]);
    base = branch;
  } catch {
    // keep the event's base commit
  }
  const commits = readCommits(repo, base, pr.head.sha);
  report(checkBranch({ base: pr.base.ref, head: pr.head.ref }, commits, loadSettings()));
}
