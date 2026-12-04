import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { report } from './action.ts';

// Runs report() with a fresh output file and returns what it wrote there.
function outputOf(problems: string[]): string {
  const file = join(mkdtempSync(join(tmpdir(), 'lookout-')), 'output');
  writeFileSync(file, '');
  const saved = { output: process.env.GITHUB_OUTPUT, code: process.exitCode, log: console.log };
  process.env.GITHUB_OUTPUT = file;
  console.log = () => {};
  try {
    report(problems);
  } finally {
    process.env.GITHUB_OUTPUT = saved.output;
    process.exitCode = saved.code;
    console.log = saved.log;
  }
  return readFileSync(file, 'utf8');
}

test("a failing check gives its first problem's first line as the first-line output", () => {
  assert.equal(outputOf(['The title is 80 characters.\nMore detail.', 'Another problem.']), 'first-line=The title is 80 characters.\n');
});

test('a passing check gives no first line', () => {
  assert.equal(outputOf([]), '');
});
