# lookout

Checks for pull requests, shared by every repo through one core workflow.

- `settings.json` holds the org's values: the owner, the agents, the tracker's issue key and link template, and the
  repos. Each is kept by its GitHub or tracker ID; logins, names and keys are labels. Checks read it, and a test fails if
  code names one of these values directly. Change the issue key there and the checks expect the new key.
- `checks/lib/issue.ts` looks up a pull request's issue once, through any tracker, and keeps it by the pull request's ID.
- `checks/names.ts` is the one list of check names. Rule sets require these names.
- `checks/<name>/` holds each check: a node24 action run from `index.ts`, its rule, and the rule's tests.
- `checks/report/` keeps one comment on each pull request: every check in `names.ts`, its result and, for a failure,
  its first line. It updates in place on each run. In `core.yml` the `report` job's `needs:` names every check job.
- `.github/workflows/core.yml` runs every listed check, then the report. Call it from another repo, granting the
  report's comment permission:

```yaml
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]
jobs:
  lookout:
    permissions:
      contents: read
      pull-requests: write
    uses: ThePearPoet143/lookout/.github/workflows/core.yml@dev
```

Run the tests with `node --test` (Node 22.18 or newer; no packages to install).
