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

The checks themselves need no packages: `node --test` runs their tests on Node 22.18 or newer.

## The page

lookout is also a pnpm workspace of three packages:

- `packages/shared-types`: the shapes of a pull request and its checks.
- `packages/server`: serves the saved records in `packages/server/records/` at `/api/pull-requests`.
- `packages/screens`: the page in the browser. It gets its data only through the server's API; the lint
  fails any import from the server into the screens, so nothing the server holds reaches the browser.

```sh
pnpm install
pnpm dev        # the page on http://localhost:5173, the server on 127.0.0.1:8787
pnpm test       # every test, checks included
pnpm lint
pnpm typecheck
```

The records are sample data about ThePearPoet143/ci-sandbox pull requests; lookout does not read GitHub yet.
