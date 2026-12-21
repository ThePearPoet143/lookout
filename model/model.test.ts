import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSettings } from '../lib/settings.ts';
import { buildModel } from './index.ts';
import type { Model } from './types.ts';
import { validate } from './validate.ts';

const model = buildModel(loadSettings());

test('the model has no problems', () => {
  assert.deepEqual(validate(model), []);
});

test('a rule with no holder is a problem', () => {
  const broken = { ...model, rules: [...model.rules, { ...model.rules[0], id: 'no-holder', holder: undefined }] };
  assert.match(validate(broken as unknown as Model).join('\n'), /rule "no-holder" has no holder/);
});

test('a rule held by a check the model lacks is a problem', () => {
  const broken = { ...model, rules: [{ ...model.rules[0], id: 'ghost', holder: { check: 'no-such-check' } }] };
  assert.match(validate(broken as unknown as Model).join('\n'), /rule "ghost" is held by check "no-such-check"/);
});

test('a rule held by judgment with no reason is a problem', () => {
  const broken = { ...model, rules: [{ ...model.rules[0], id: 'why', holder: { judgment: ' ' } }] };
  assert.match(validate(broken).join('\n'), /rule "why" is held by judgment but gives no reason/);
});

test('a check with no failing example is a problem', () => {
  const check = model.checks[0];
  const broken = { ...model, checks: [{ ...check, examples: { ...check.examples, failing: [] } }] };
  assert.match(validate(broken as unknown as Model).join('\n'), new RegExp(`check "${check.id}" has no failing example`));
});

test('a check with no passing example is a problem', () => {
  const check = model.checks[0];
  const broken = { ...model, checks: [{ ...check, examples: { ...check.examples, passing: [] } }] };
  assert.match(validate(broken).join('\n'), new RegExp(`check "${check.id}" has no passing example`));
});

test('a glossary term whose ruled-out synonym is another term is a problem', () => {
  const [a, b] = model.glossary;
  const broken = { ...model, glossary: [{ ...a, altLabel: [b.prefLabel] }, b] };
  assert.match(validate(broken).join('\n'), new RegExp(`"${b.prefLabel}" is both a term and a ruled-out synonym`));
});
