const TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci', 'build', 'perf', 'style', 'revert'];
const MAX_LENGTH = 72;

// A title reads `type(scope): what changed (KEY-12)`, at most 72 characters.
export function checkTitle(title: string, issuePrefix: string): string[] {
  const problems: string[] = [];
  if (!/^[A-Z][A-Z0-9]*$/.test(issuePrefix)) {
    return [`The issue-prefix input "${issuePrefix}" must be upper-case letters and digits, like FAB.`];
  }
  if (title.length > MAX_LENGTH) {
    problems.push(`The title is ${title.length} characters; the most is ${MAX_LENGTH}.`);
  }
  const shape = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.* \\(${issuePrefix}-\\d+\\)$`);
  if (!shape.test(title)) {
    problems.push(`The title must read "type(scope): what changed (${issuePrefix}-12)", with type one of ${TYPES.join(', ')}.`);
  }
  return problems;
}
