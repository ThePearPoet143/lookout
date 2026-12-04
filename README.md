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

Run the tests with `node --test` (Node 22.18 or newer; no packages to install).

## Agents

- `AGENTS.md` holds the rules for every agent tool. Codex reads it directly; `CLAUDE.md` imports it with `@AGENTS.md`,
  so Claude Code loads the same rules.
- `docs/rules.md` lists every rule as a check or judgment, what holds it, and why. `docs.test.ts` keeps the table
  honest.
- `.github/pull_request_template.md` has the sections `pr-body` checks.
- Shared skills go in `.agents/skills/<name>/SKILL.md`, where Codex looks for them. Claude Code reads skills from
  `.claude/skills/` instead. There are none yet.
