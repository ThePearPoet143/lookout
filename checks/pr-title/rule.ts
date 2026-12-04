import type { Settings } from '../lib/settings.ts';
import { DEFAULT_LIMITS, type Limits } from '../lib/repo-settings.ts';

const TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci', 'build', 'perf', 'style', 'revert'];

// A title reads `type(scope): what changed (KEY-12)`, at most maxLength
// characters, with KEY the issue key from the settings.
export function checkTitle(title: string, settings: Settings, limits: Limits['pr-title'] = DEFAULT_LIMITS['pr-title']): string[] {
  const key = settings.tracker.team.key;
  const problems: string[] = [];
  if (title.length > limits.maxLength) {
    problems.push(`The title is ${title.length} characters; the most is ${limits.maxLength}.`);
  }
  const shape = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.* \\(${key}-\\d+\\)$`);
  if (!shape.test(title)) {
    problems.push(`The title must read "type(scope): what changed (${key}-12)", with type one of ${TYPES.join(', ')}.`);
  }
  return problems;
}
