import type { Settings } from '../lib/settings.ts';
import type { Check } from '../model/types.ts';

export const TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci', 'build', 'perf', 'style', 'revert'] as const;
export const MAX_LENGTH = 72;

/** The pull request title: `type(scope): what changed for the reader`, at most 72 characters, no issue key. */
export function prTitle(settings: Settings): Check<string> {
  const key = settings.tracker.team.key;
  const shape = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S`);
  const issueKey = new RegExp(`\\b${key}-\\d+\\b`, 'i');
  const typeList = TYPES.join(', ');

  return {
    id: 'pr-title',
    reads: ['pull_request.title'],
    failsWhen: `the title isn't \`type(scope): text\` with a type of ${typeList}, is over ${MAX_LENGTH} characters, or names an issue key such as \`${key}-12\`.`,
    skipsWhen: 'there is no pull_request event to read the title from, as on a laptop without `GITHUB_EVENT_PATH`.',
    read(event) {
      const title = (event as { pull_request?: { title?: unknown } } | undefined)?.pull_request?.title;
      if (typeof title !== 'string') {
        return { skip: 'No pull_request event, so no title to read. CI gives one in GITHUB_EVENT_PATH; on a laptop, point GITHUB_EVENT_PATH at a saved payload.' };
      }
      return { input: title };
    },
    judge(title) {
      const problems: string[] = [];
      if (!shape.test(title)) {
        problems.push(`The title must read "type(scope): what changed for the reader", with type one of ${typeList}; the scope is optional, lowercase.`);
      }
      const length = [...title].length;
      if (length > MAX_LENGTH) problems.push(`The title is ${length} characters; the most is ${MAX_LENGTH}.`);
      const found = issueKey.exec(title);
      if (found) problems.push(`The title names the issue key "${found[0]}"; the description's "Fixes" line names the issue, so drop it from the title.`);
      return problems;
    },
    examples: {
      passing: [
        { input: 'feat(model): rules say what holds them', note: 'A type, a scope and text.' },
        { input: 'fix: skipped checks count separately', note: 'The scope is optional.' },
        { input: `docs(readme): ${'x'.repeat(MAX_LENGTH - 'docs(readme): '.length)}`, note: `Exactly ${MAX_LENGTH} characters.` },
      ],
      failing: [
        { input: `fix(report): skipped checks count separately (${key}-12)`, note: 'The old repo let an issue key through; the title must not name one.' },
        { input: `${key}-12: skipped checks count separately`, note: 'An issue key where the type goes.' },
        { input: 'Skipped checks count separately', note: 'No type.' },
        { input: 'fix:skipped checks count separately', note: 'No space after the colon.' },
        { input: 'fixes(report): skipped checks count separately', note: 'Not one of the types.' },
        { input: `feat: ${'x'.repeat(MAX_LENGTH - 'feat: '.length + 1)}`, note: `${MAX_LENGTH + 1} characters.` },
      ],
    },
  };
}
