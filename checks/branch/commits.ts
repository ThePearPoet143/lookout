// The pull request's own commits, read with git from a full clone.
import { execFileSync } from 'node:child_process';
import type { Commit } from './rule.ts';

// The commits on head and not on base, oldest first. A merge commit is marked
// mergesBase when every parent but the first is already on base: it brings the
// base branch in, whatever its subject says.
export function readCommits(repo: string, base: string, head: string): Commit[] {
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
  const onBase = (sha: string) => {
    try {
      git('merge-base', '--is-ancestor', sha, base);
      return true;
    } catch {
      return false;
    }
  };
  const log = git('log', '--reverse', '--format=%H %P%x00%s%x00', `${base}..${head}`);
  return log
    .split('\0\n')
    .filter((entry) => entry.trim() !== '')
    .map((entry) => {
      const [ids, subject] = entry.split('\0');
      const [sha, , ...others] = ids.trim().split(' ');
      return { sha, subject, mergesBase: others.length > 0 && others.every(onBase) };
    });
}
