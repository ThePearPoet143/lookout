import type { Settings } from '../lib/settings.ts';
import type { Concept } from './types.ts';

/** Each key word has one meaning. Use the prefLabel; the altLabels are ruled out. */
export function glossary(settings: Settings): Concept[] {
  const key = settings.tracker.team.key;
  return [
    {
      prefLabel: 'rule',
      altLabel: ['policy', 'guideline', 'convention'],
      definition: 'Something agents must or must not do. Each rule is written once, in the model, and names its holder.',
    },
    {
      prefLabel: 'holder',
      altLabel: ['enforcer', 'gate'],
      definition: 'What decides whether a rule was kept: a check, or judgment.',
    },
    {
      prefLabel: 'check',
      altLabel: ['validation', 'guard', 'lint'],
      definition: 'A program that reads only the pull request at a fixed commit, from the event payload, and passes, fails with what to fix, or skips. Same input, same answer.',
    },
    {
      prefLabel: 'judgment',
      altLabel: ['manual check', 'honor system'],
      definition: 'The holder of a rule no machine can decide yet. It says why.',
    },
    {
      prefLabel: 'example',
      altLabel: ['fixture', 'test case'],
      definition: 'An input given with a check, and the answer the check must give. A check\'s examples run as its tests, and each check has at least one failing example.',
    },
    {
      prefLabel: 'skipped',
      altLabel: ['neutral', 'ignored'],
      definition: 'A check had nothing to read, such as no pull_request event. Skipped is neither passed nor failed.',
    },
    {
      prefLabel: 'required',
      altLabel: ['blocking', 'mandatory'],
      definition: 'A check GitHub won\'t merge a pull request without. Rule sets make a check required; none are yet.',
    },
    {
      prefLabel: 'generated file',
      altLabel: ['derived file', 'docs copy'],
      definition: 'A file `pnpm generate` writes from the model, which says so near its top. A test fails if it differs from what the model gives.',
    },
    {
      prefLabel: 'issue key',
      altLabel: ['ticket number', 'issue ID'],
      definition: `The tracker's name for an issue: the team key in settings.json, a dash and a number, such as \`${key}-12\`.`,
    },
    {
      prefLabel: 'owner',
      altLabel: ['admin', 'maintainer'],
      definition: `The person named as owner in settings.json (now \`${settings.owner.login}\`). Only the owner merges into \`main\`.`,
    },
    {
      prefLabel: 'agent',
      altLabel: ['bot', 'assistant'],
      definition: 'An AI tool that writes code here. On GitHub it acts as the agents\' app in settings.json.',
    },
  ];
}
