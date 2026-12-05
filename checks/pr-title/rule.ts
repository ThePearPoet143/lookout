import { DEFAULT_LIMITS, type Limits } from '../lib/repo-settings.ts';

const TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci', 'build', 'perf', 'style', 'revert'];
// GitHub's Revert button titles its pull request `Revert "<original title>"`.
export const REVERT_BUTTON_TITLE = /^Revert ".*"$/;

// A title reads `type(scope): what changed for the reader`, at most maxLength
// characters. A Revert button title passes as it is: the original title was
// already checked, and the button adds to its length.
export function checkTitle(title: string, limits: Limits['pr-title'] = DEFAULT_LIMITS['pr-title']): string[] {
  if (REVERT_BUTTON_TITLE.test(title)) return [];
  const problems: string[] = [];
  if (title.length > limits.maxLength) {
    problems.push(`The title is ${title.length} characters; the most is ${limits.maxLength}.`);
  }
  const shape = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.*$`);
  if (!shape.test(title)) {
    problems.push(`The title must read "type(scope): what changed", with type one of ${TYPES.join(', ')}.`);
  }
  return problems;
}
