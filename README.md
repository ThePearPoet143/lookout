# lookout

Checks for pull requests, shared by every repo through one core workflow.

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
    with:
      issue-prefix: FAB
```

Run the tests with `node --test` (Node 22.18 or newer; no packages to install).
