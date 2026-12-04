// The rule sets for each repo's dev and main branches, as bodies for GitHub's
// rulesets API. The required checks come from checks/names.ts, the one list,
// plus any checks a repo's own workflows run (ownChecks in settings.json).
import { CHECK_NAMES } from '../checks/names.ts';

// The job in a caller's workflow that runs core.yml. GitHub names each check
// "<caller job> / <check>", so the rule sets require those names.
export const CALLER_JOB = 'lookout';

export const BRANCHES = ['dev', 'main'] as const;

export type Rule = { type: string; parameters?: Record<string, any> };
export type Ruleset = {
  name: string;
  target: 'branch';
  enforcement: 'active';
  bypass_actors: [];
  conditions: { ref_name: { include: string[]; exclude: string[] } };
  rules: Rule[];
};

export function requiredChecks(names: readonly string[] = CHECK_NAMES): string[] {
  return names.map((name) => `${CALLER_JOB} / ${name}`);
}

export function buildRulesets(names: readonly string[] = CHECK_NAMES, ownChecks: readonly string[] = []): Ruleset[] {
  return BRANCHES.map((branch) => ({
    name: `lookout: ${branch}`,
    target: 'branch',
    enforcement: 'active',
    bypass_actors: [],
    conditions: { ref_name: { include: [`refs/heads/${branch}`], exclude: [] } },
    rules: [
      { type: 'deletion' },
      { type: 'non_fast_forward' },
      {
        type: 'pull_request',
        parameters: {
          required_approving_review_count: 1,
          dismiss_stale_reviews_on_push: true,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_review_thread_resolution: false,
          allowed_merge_methods: ['merge', 'squash', 'rebase'],
        },
      },
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: false,
          do_not_enforce_on_create: false,
          required_status_checks: [...requiredChecks(names), ...ownChecks].map((context) => ({ context })),
        },
      },
    ],
  }));
}

// Each rule of a rule set, in plain words.
export function describeRuleset(set: Ruleset): string[] {
  return set.rules.map((rule) => {
    const p = rule.parameters ?? {};
    switch (rule.type) {
      case 'deletion': return 'no deleting the branch';
      case 'non_fast_forward': return 'no force-push';
      case 'pull_request': {
        const n = p.required_approving_review_count;
        return `changes only through pull requests, ${n} approval${n === 1 ? '' : 's'}`;
      }
      case 'required_status_checks':
        return `required checks: ${p.required_status_checks.map((c: { context: string }) => c.context).join(', ')}`;
      default: return rule.type;
    }
  });
}
