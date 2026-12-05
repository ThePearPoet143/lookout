# lookout

Checks for pull requests, shared by every repo through one core workflow.

- `settings.json` holds the org's values: the owner, the agents, the tracker's issue key and link template, and the
  repos. Each is kept by its GitHub or tracker ID; logins, names and keys are labels. Checks read it, and a test fails if
  code names one of these values directly. Change the issue key there and the checks expect the new key.
- `checks/lib/issue.ts` looks up a pull request's issue once, through any tracker, and keeps it by the pull request's ID.
  It reads the key from the description's `Fixes KEY-N` first line, or else from the branch name.
- `.github/lookout.json` in a calling repo sets its text limits, read from the pull request's base branch so a pull
  request can't loosen its own: `{ "pr-title": { "maxLength": 72 }, "pr-body": { "maxWords": 80 } }`. `maxWords`
  limits the description's opening paragraph. Without the file, these defaults apply.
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

Daily jobs, in `.github/workflows/daily.yml`, run each day and by hand; a failed run is a finding:

- `daily/links/` checks every link in lookout's Markdown files and in comments that are only a link: a relative link
  must name a file that exists, and a web link must load.
- `daily/issue-audit/` reads the open issues of the tracker connected to lookout and checks each has a title of at most
  60 characters, a body of at most 80 words outside its agent notes, and a "Done when:" line. Its log names issues by
  key, never by title. The tracker's credentials live in lookout's settings, held by lookout's app, never in the repo
  or its secrets; until the app connects one, the audit is skipped and its log says so.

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
