import { fixesKey } from '../lib/issue.ts';
import { DEFAULT_LIMITS, type Limits } from '../lib/repo-settings.ts';
import type { Settings } from '../lib/settings.ts';
import { REVERT_BUTTON_TITLE } from '../pr-title/rule.ts';

const SECTIONS = ['Proof', 'Tests', 'Not in this change', 'Who did the work'];
// A revert's title starts "revert:" or "revert(scope):", or is GitHub's Revert
// button title, `Revert "<original title>"`.
const REVERT_TITLE = /^revert(\([a-z0-9-]+\))?!?:/;

// A description reads:
//   Fixes KEY-N
//   Related: … (optional)
//   an opening paragraph of at most maxWords words
//   ## Proof, ## Tests, ## Not in this change, ## Who did the work, with
//   "- Written by <model>, in <tool>" and "- Checked by <who>".
// A revert is exempt from all that, but names the pull request it undoes:
// "Reverts #110", or "Reverts owner/repo#110" for the pull request's own repo,
// as GitHub's Revert button writes it.
export function checkBody(
  body: string | null,
  settings: Settings,
  limits: Limits['pr-body'] = DEFAULT_LIMITS['pr-body'],
  pr: { title: string; repo: string } = { title: '', repo: '' },
): string[] {
  const text = (body ?? '').replace(/\r\n/g, '\n');
  if (REVERT_TITLE.test(pr.title) || REVERT_BUTTON_TITLE.test(pr.title)) return checkRevert(text, pr.repo);

  const key = settings.tracker.team.key;
  const problems: string[] = [];
  const headings = [...text.matchAll(/^## (.+?)\s*$/gm)].map((m) => ({ name: m[1], at: m.index, end: m.index + m[0].length }));

  const fixes = fixesKey(text, settings);
  if (!fixes) problems.push(`The description's first line must be "Fixes ${key}-N", with N the number of the issue it fixes.`);

  // The opening: what comes before the first section, after the Fixes and Related lines.
  const lines = text.slice(0, headings[0]?.at ?? text.length).trim().split('\n');
  if (fixes) lines.shift();
  while (lines.length > 0 && /^Related:/.test(lines[0].trim())) lines.shift();
  const words = lines.join(' ').split(/\s+/).filter(Boolean).length;
  if (words === 0) {
    problems.push('The description needs an opening paragraph before the first section: what was wrong, and what happens now.');
  } else if (words > limits.maxWords) {
    problems.push(`The opening paragraph is ${words} words; the most is ${limits.maxWords}.`);
  }

  for (const name of SECTIONS) {
    if (!headings.some((h) => h.name === name)) problems.push(`The description needs a "## ${name}" section.`);
  }
  const who = headings.findIndex((h) => h.name === 'Who did the work');
  if (who >= 0) {
    const section = text.slice(headings[who].end, headings[who + 1]?.at ?? text.length);
    if (!/^\s*[-*] Written by \S.*, in \S.*$/m.test(section)) {
      problems.push('"## Who did the work" needs a "- Written by <model>, in <tool>" line.');
    }
    if (!/^\s*[-*] Checked by \S.*$/m.test(section)) {
      problems.push('"## Who did the work" needs a "- Checked by <who>" line.');
    }
  }
  return problems;
}

function checkRevert(text: string, repo: string): string[] {
  const named = [...text.matchAll(/^Reverts ([\w.-]+\/[\w.-]+)?#\d+\s*$/gm)]
    .some((m) => m[1] === undefined || m[1].toLowerCase() === repo.toLowerCase());
  if (named) return [];
  return [`A revert needs a "Reverts #N" or "Reverts ${repo}#N" line naming the pull request it undoes.`];
}
