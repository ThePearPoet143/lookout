import type { Settings } from '../lib/settings.ts';

export type Commit = { sha: string; subject: string; files: string[] };

// A test file by its name (thing.test.ts, thing.spec.js, thing_test.go,
// test_thing.py) or its folder (test/, tests/, __tests__/).
const TEST_FILE = /(^|\/)(tests?|__tests__)\/|[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+$/;
// A docs file: a text format, or anything under docs/.
const DOCS_FILE = /(^|\/)docs\/|\.(md|mdx|markdown|rst|txt)$/i;

const isTest = (file: string) => TEST_FILE.test(file);
const isCode = (file: string) => !isTest(file) && !DOCS_FILE.test(file);

// When the pull request changes both tests and code, a commit changing only
// test files must come before the first commit changing code. Commits with no
// files, or only docs, don't count either way.
export function checkTestFirst(commits: Commit[], settings: Settings): string[] {
  const files = commits.flatMap((c) => c.files);
  if (!files.some(isTest) || !files.some(isCode)) return [];
  for (const commit of commits) {
    if (commit.files.length > 0 && commit.files.every(isTest)) return [];
    const code = commit.files.find(isCode);
    if (code) {
      return [
        `Commit ${commit.sha.slice(0, 7)} "${commit.subject}" changes code (${code}) before any commit that changes only tests. ` +
          `Push the failing test in its own commit first, like "${settings.tracker.team.key}-N: add failing test for …".`,
      ];
    }
  }
  return [];
}
