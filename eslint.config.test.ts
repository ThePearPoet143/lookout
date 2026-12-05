import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: new URL('.', import.meta.url).pathname });

// Lints code as if it sat at `file`, and returns the ids of the rules it breaks.
async function lint(code: string, file: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath: file });
  return result.messages.map((m) => m.ruleId);
}

const SCREEN = 'packages/screens/src/planted.ts';

test('screens cannot import the server by package name', async () => {
  assert.deepEqual(await lint("import { createApp } from '@lookout/server';", SCREEN), ['no-restricted-imports']);
  assert.deepEqual(await lint("import x from '@lookout/server/src/app.ts';", SCREEN), ['no-restricted-imports']);
});

test('screens cannot import the server by relative path', async () => {
  assert.deepEqual(await lint("import { createApp } from '../../server/src/app.ts';", SCREEN), [
    'no-restricted-imports',
  ]);
  assert.deepEqual(await lint("import x from '../../../packages/server/src/records.ts';", SCREEN), [
    'no-restricted-imports',
  ]);
});


test('screens cannot import the server dynamically', async () => {
  for (const source of [
    "'@lookout/server'",
    "'@lookout/server/src/app.ts'",
    "'../../server/src/app.ts'",
    "'../../../packages/server/src/records.ts'",
    '`../../server/src/app.ts`',
  ]) {
    assert.deepEqual(await lint(`const m = await import(${source});`, SCREEN), ['no-restricted-syntax'], source);
  }
});
