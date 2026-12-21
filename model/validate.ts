import type { Model } from './types.ts';

/** Problems with the model, each a sentence saying what to fix. None means it holds together. */
export function validate(model: Model): string[] {
  const problems: string[] = [];
  const checkIds = new Set(model.checks.map((c) => c.id));

  const seenRules = new Set<string>();
  for (const rule of model.rules) {
    if (seenRules.has(rule.id)) problems.push(`rule "${rule.id}" appears twice; give each rule its own id.`);
    seenRules.add(rule.id);
    const holder = rule.holder as Model['rules'][number]['holder'] | undefined;
    if (!holder || (!('check' in holder) && !('judgment' in holder))) {
      problems.push(`rule "${rule.id}" has no holder; give it { check: '<check id>' } or { judgment: '<why no machine can decide it>' }.`);
    } else if ('check' in holder && !checkIds.has(holder.check)) {
      problems.push(`rule "${rule.id}" is held by check "${holder.check}", which the model doesn't have; checks: ${[...checkIds].join(', ')}.`);
    } else if ('judgment' in holder && !holder.judgment?.trim()) {
      problems.push(`rule "${rule.id}" is held by judgment but gives no reason; say why no machine can decide it.`);
    }
  }

  for (const check of model.checks) {
    if (!check.examples.passing?.length) problems.push(`check "${check.id}" has no passing example; add one to its examples.`);
    if (!check.examples.failing?.length) problems.push(`check "${check.id}" has no failing example; add the real mistake it catches.`);
    if (!check.reads.length) problems.push(`check "${check.id}" doesn't say what it reads.`);
  }

  const terms = new Set(model.glossary.map((c) => c.prefLabel));
  for (const concept of model.glossary) {
    for (const alt of concept.altLabel) {
      if (terms.has(alt)) problems.push(`"${alt}" is both a term and a ruled-out synonym of "${concept.prefLabel}"; it can have only one meaning.`);
    }
  }
  return problems;
}
