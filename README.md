# lookout

Checks for pull requests, shared by every repo through one core workflow.

- `settings.json` holds the org's values: the owner, the agents, the tracker's issue key and link template, and the
  repos. Each is kept by its GitHub or tracker ID; logins, names and keys are labels. Checks read it, and a test fails if
  code names one of these values directly. Change the issue key there and the checks expect the new key.
- `checks/lib/issue.ts` looks up a pull request's issue once, through any tracker, and keeps it by the pull request's ID.
- `checks/names.ts` is the one list of check names. Rule sets require these names.
- `checks/<name>/` holds each check: a node24 action run from `index.ts`, its rule, and the rule's tests.
- `.github/workflows/core.yml` runs every listed check. Call it from another repo:

```yaml
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]
jobs:
  lookout:
    uses: ThePearPoet143/lookout/.github/workflows/core.yml@dev
```

Rule sets and releases:

- `rulesets/rulesets.ts` holds the rule sets for dev and main: changes only through pull requests, one approval, no
  force-push, no deleting the branch, and every check in `checks/names.ts`, required as `lookout / <check>`. A repo's
  `ownChecks` in `settings.json`, like lookout's `tests`, are required too, by their own names.
- `node rulesets/apply.ts` is a dry run: it prints the rules it would apply to each repo in `settings.json` and changes
  nothing. With `GH_TOKEN` set it also reads each repo's current rule sets. `--apply` creates or updates them; it
  needs a token with admin rights, so the owner runs it. `--repo <owner/name>` limits either to one repo in
  `settings.json`; any other name is an error and nothing is applied.
- `.github/workflows/release.yml` tags a commit `vX.Y.Z` and writes the notes GitHub generates. It is a dry run by
  default, showing the tag and notes; a real release runs from main only. Run it by hand, or call it from another repo.

Run the tests with `node --test` (Node 22.18 or newer; no packages to install).
