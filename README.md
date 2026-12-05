# lookout

Checks for pull requests, shared by every repo through one core workflow.

- `settings.json` holds the org's values: the owner, the agents, the tracker's issue key and link template, and the
  repos. Each is kept by its GitHub or tracker ID; logins, names and keys are labels. Checks read it, and a test fails if
  code names one of these values directly. Change the issue key there and the checks expect the new key.
- `checks/lib/issue.ts` looks up a pull request's issue once, through any tracker, and keeps it by the pull request's ID.
  It reads the key from the description's `Fixes KEY-N` first line, or else from the branch name.
- `.github/lookout.json` in a calling repo sets its text limits, read from the pull request's base branch so a pull
  request can't loosen its own: `{ "pr-title": { "maxLength": 72 }, "pr-body": { "maxWords": 80 } }`. `maxWords`
  limits the description's opening paragraph. Without the file, these defaults apply. The same file sets the size
  check, under `size`:

  ```json
  "size": {
    "sizes": { "XS": 0, "S": 10, "M": 30, "L": 100, "XL": 500, "XXL": 1000 },
    "reviewFrom": "M",
    "failFrom": null,
    "ignored": ["pnpm-lock.yaml", "package-lock.json", "*.lock", "go.sum", "dist/**", "build/**", "vendor/**",
      "node_modules/**", "*.min.js", "*.generated.*"]
  }
  ```

  Each size starts at its number of changed lines (added plus removed); `size:<size>` labels the pull request.
  From `reviewFrom` it also gets `needs-ai-review`, meaning an AI review is needed; from `failFrom` the check fails
  unless the pull request is labelled `size-exempt` (re-run the check after labelling). `null` means never; by
  default no size fails. Paths matching
  `ignored` aren't counted; a glob without a slash matches the file name in any folder, and a repo's list replaces
  the defaults. A release, dev into main, gets no size verdict.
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

The AI review status:

- An AI review is a pull request comment that starts with `<!-- review:ai -->`, holds a table with the columns
  Finding, Verdict and Evidence, and ends with a line naming the model. Each verdict is `Fixed in <commit>` (a commit
  on the pull request), `By design`, `Noted`, `Not needed yet` or `Wrong`. Only comments by the owner or the agents in
  `settings.json` count, by GitHub ID.
- `.github/workflows/review.yml` sets the commit status `review:ai` on the pull request's head from the newest such
  comment: success when every finding has a verdict and every "Fixed in" commit is on the pull request; failure,
  naming the finding or commit, when not; pending when there is no review, or it is older than the head commit.
- It is a commit status set by a job, not a check job in `names.ts`: a run from a comment is on the default branch,
  so a job's own check would land there, not on the pull request. It needs no report row; the status shows on its own.
- A caller adds a second workflow that runs on pushes and on comments. GitHub starts comment runs only from the
  default branch's copy of this file, so it takes effect once it is merged there:

```yaml
on:
  pull_request:
    types: [opened, reopened, synchronize]
  issue_comment:
    types: [created, edited]
jobs:
  review:
    permissions:
      contents: read
      pull-requests: read
      statuses: write
    uses: ThePearPoet143/lookout/.github/workflows/review.yml@dev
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

## Agents

- `AGENTS.md` holds the rules for every agent tool. Codex reads it directly; `CLAUDE.md` imports it with `@AGENTS.md`,
  so Claude Code loads the same rules.
- `docs/rules.md` lists every rule as a check or judgment, what holds it, and why. `docs.test.ts` keeps the table
  honest.
- `.github/pull_request_template.md` has the sections `pr-body` checks.
- Shared skills go in `.agents/skills/<name>/SKILL.md`, where Codex looks for them. Claude Code reads skills from
  `.claude/skills/` instead. There are none yet.
