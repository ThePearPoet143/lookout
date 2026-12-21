// The title check reads only the pull_request event's payload, and skips without one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSettings } from '../lib/settings.ts';
import { prTitle } from './pr-title.ts';

const settings = loadSettings();
const check = prTitle(settings);
const key = settings.tracker.team.key;

test('it reads the title from the pull_request event', () => {
  assert.deepEqual(check.read({ pull_request: { title: 'fix: a thing' } }), { input: 'fix: a thing' });
});

test('it skips when there is no pull_request event', () => {
  assert.ok('skip' in check.read(undefined));
  assert.ok('skip' in check.read({ push: {} }));
});

test('an issue key in the title fails, in any case, with a message naming it', () => {
  assert.match(check.judge(`fix: count skips (${key}-12)`).join('\n'), new RegExp(`${key}-12`));
  assert.notDeepEqual(check.judge(`fix: count skips (${key.toLowerCase()}-12)`), []);
});
