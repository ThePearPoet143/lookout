// The pull request's own commits and the files each changes, read with git
// from a full clone.
import { execFileSync } from 'node:child_process';
import type { Commit } from './rule.ts';

// The commits on head and not on base, oldest first. Merge commits are left
// out: what they bring in is in the merged commits, or already on base.
export function readCommits(repo: string, base: string, head: string): Commit[] {
  const log = execFileSync(
    'git',
    ['-C', repo, 'log', '--reverse', '--no-merges', '--no-renames', '--name-only', '--format=%x00%H%x00%s', `${base}..${head}`],
    { encoding: 'utf8' },
  );
  // Each commit reads "\0<sha>\0<subject>\n<file>\n<file>…".
  const parts = log.split('\0');
  const commits: Commit[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const [subject, ...files] = parts[i + 1].split('\n');
    commits.push({ sha: parts[i], subject, files: files.filter((f) => f !== '').sort() });
  }
  return commits;
}
