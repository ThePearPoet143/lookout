// The one model: the glossary, the rules and the checks. AGENTS.md and docs/rules.md are generated from it.
import { prTitle } from '../checks/pr-title.ts';
import type { Settings } from '../lib/settings.ts';
import { glossary } from './glossary.ts';
import { rules } from './rules.ts';
import type { Model } from './types.ts';

export function buildModel(settings: Settings): Model {
  return {
    glossary: glossary(settings),
    rules: rules(settings),
    checks: [prTitle(settings)],
  };
}
