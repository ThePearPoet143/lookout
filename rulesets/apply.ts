// Applies the rule sets to each repo in settings.json through GitHub's rulesets API.
//
//   node rulesets/apply.ts           a dry run: prints the rules it would apply, changes nothing
//   node rulesets/apply.ts --apply   creates or updates the rule sets; needs a token with admin rights
//   --repo <owner/name>              plans or applies that one repo's rule sets; it must be in settings.json
//
// The token comes from GH_TOKEN or GITHUB_TOKEN. Without one, a dry run prints the
// rules but can't compare them with the rule sets each repo has now.
import { fileURLToPath } from 'node:url';
import { gitHubApi, type Api } from '../checks/lib/github.ts';
import { loadSettings, type Repo } from '../checks/lib/settings.ts';
import { buildRulesets, describeRuleset, type Ruleset } from './rulesets.ts';

export type { Api };

export async function applyRulesets(options: {
  repos: Repo[];
  repo?: string;
  rulesetsFor: (repo: Repo) => Ruleset[];
  api?: Api;
  dryRun: boolean;
  log: (line: string) => void;
}): Promise<void> {
  const { rulesetsFor, api, dryRun, log } = options;
  const repos = options.repo === undefined ? options.repos : options.repos.filter((r) => r.name === options.repo);
  if (repos.length === 0) throw new Error(`${options.repo} is not a repo in settings.json; nothing was applied.`);
  if (!dryRun && !api) throw new Error('Applying the rule sets needs a token in GH_TOKEN or GITHUB_TOKEN.');
  log(dryRun ? 'Dry run: nothing changes.' : 'Applying the rule sets.');

  for (const repo of repos) {
    log('');
    log(`${repo.name}`);
    const rulesets = rulesetsFor(repo);
    const current = api ? await currentRulesets(api, repo) : undefined;
    if (api && !current) log('  (could not read the current rule sets)');

    for (const set of rulesets) {
      const existing = current?.find((r) => r.name === set.name);
      const action = !current ? 'would apply' : existing ? `would update #${existing.id}` : 'would create';
      log(`  ${dryRun ? action : action.replace('would ', '')} "${set.name}" on ${set.conditions.ref_name.include.join(', ')}`);
      for (const line of describeRuleset(set)) log(`    - ${line}`);
      if (dryRun || !api) continue;

      const res = existing
        ? await api('PUT', `/repos/${repo.name}/rulesets/${existing.id}`, set)
        : await api('POST', `/repos/${repo.name}/rulesets`, set);
      if (res.status >= 300) throw new Error(`${repo.name}: "${set.name}" failed with ${res.status}: ${JSON.stringify(res.data)}`);
    }
    const others = current?.filter((r) => !rulesets.some((s) => s.name === r.name)) ?? [];
    for (const other of others) log(`  left as it is: "${other.name}" (#${other.id})`);
  }
}

async function currentRulesets(api: Api, repo: Repo): Promise<{ id: number; name: string }[] | undefined> {
  const res = await api('GET', `/repos/${repo.name}/rulesets`);
  return res.status === 200 && Array.isArray(res.data) ? res.data : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  const at = process.argv.indexOf('--repo');
  const repo = at === -1 ? undefined : process.argv[at + 1];
  if (at !== -1 && (!repo || repo.startsWith('--'))) throw new Error('--repo needs a repo name, like owner/name.');
  await applyRulesets({
    repos: loadSettings().repos,
    repo,
    rulesetsFor: (repo) => buildRulesets(undefined, repo.ownChecks),
    api: token ? gitHubApi(token) : undefined,
    dryRun: !process.argv.includes('--apply'),
    log: (line) => console.log(line),
  });
}
