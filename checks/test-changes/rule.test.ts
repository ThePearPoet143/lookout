import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTestChanges, countLines, parseDiff } from './rule.ts';

// What `git diff --unified=0 base...head` prints, cut to what the rule reads.
const deletesTest = `diff --git a/src/sum.test.ts b/src/sum.test.ts
deleted file mode 100644
index 1111111..0000000
--- a/src/sum.test.ts
+++ /dev/null
@@ -1,3 +0,0 @@
-import { sum } from './sum.ts';
-
-test('adds', () => assert.equal(sum(1, 2), 3));
`;

const changesExpected = `diff --git a/src/sum.test.ts b/src/sum.test.ts
index 1111111..2222222 100644
--- a/src/sum.test.ts
+++ b/src/sum.test.ts
@@ -3 +3 @@ import { sum } from './sum.ts';
-test('adds', () => assert.equal(sum(1, 2), 3));
+test('adds', () => assert.equal(sum(1, 2), 4));
`;

const ignore = ['/* c8', 'ignore next */'].join(' ');
const addsCoverageIgnore = `diff --git a/src/sum.ts b/src/sum.ts
index 3333333..4444444 100644
--- a/src/sum.ts
+++ b/src/sum.ts
@@ -1,0 +2,2 @@ export function sum(a: number, b: number) {
+  ${ignore}
+  if (Number.isNaN(a)) return 0;
`;

const skip = ['test', 'skip'].join('.');
const addsSkip = `diff --git a/src/sum.test.ts b/src/sum.test.ts
index 1111111..2222222 100644
--- a/src/sum.test.ts
+++ b/src/sum.test.ts
@@ -3 +3 @@ import { sum } from './sum.ts';
-test('adds', () => assert.equal(sum(1, 2), 3));
+${skip}('adds', () => assert.equal(sum(1, 2), 3));
`;

const addsTest = `diff --git a/src/sum.test.ts b/src/sum.test.ts
index 1111111..2222222 100644
--- a/src/sum.test.ts
+++ b/src/sum.test.ts
@@ -3,0 +4 @@ import { sum } from './sum.ts';
+test('adds negatives', () => assert.equal(sum(-1, -2), -3));
`;

const body = (tests: string) => `Fixes ABC-12

Some opening.

## Proof

- A run.

## Tests

${tests}

## Not in this change

- Nothing.
`;

const silent = body('- After the change: every test passes.\n- <!-- Name sum.test.ts and why. -->');
const check = (diff: string, text: string | null) => checkTestChanges(parseDiff(diff), text);

test('deleting a test file without a reason fails', () => {
  assert.deepEqual(check(deletesTest, silent), [
    'src/sum.test.ts: deletes a test file. "## Tests" needs a line naming sum.test.ts and saying why.',
  ]);
});

test('changing an expected value in an existing test without a reason fails', () => {
  assert.deepEqual(check(changesExpected, silent), [
    'src/sum.test.ts: changes or removes an assertion. "## Tests" needs a line naming sum.test.ts and saying why.',
  ]);
});

test('adding a coverage-ignore mark without a reason fails', () => {
  assert.deepEqual(check(addsCoverageIgnore, silent), [
    'src/sum.ts: adds a coverage-ignore mark. "## Tests" needs a line naming sum.ts and saying why.',
  ]);
});

test('adding a skip mark without a reason fails', () => {
  assert.deepEqual(check(addsSkip, silent), [
    'src/sum.test.ts: adds a skip or todo mark. "## Tests" needs a line naming sum.test.ts and saying why.',
  ]);
});

test('a line in "## Tests" naming the file and saying why passes', () => {
  const reasons = body(
    '- After the change: every test passes.\n' +
      '- `src/sum.test.ts`: removed, because sum is gone.\n' +
      '- sum.ts: the NaN branch is unreachable from the page.',
  );
  assert.deepEqual(check(deletesTest + addsCoverageIgnore, reasons), []);
  assert.deepEqual(check(changesExpected, reasons), []);
});

test('naming the file without saying why, or outside "## Tests", still fails', () => {
  assert.equal(check(deletesTest, body('- sum.test.ts')).length, 1);
  assert.equal(check(deletesTest, `${silent}\nsum.test.ts was removed because sum is gone.`).length, 1);
});

test('adding a new test needs no reason', () => {
  assert.deepEqual(check(addsTest, silent), []);
});

test('it counts the test lines and the code lines a pull request changes', () => {
  assert.deepEqual(countLines(parseDiff(changesExpected + addsCoverageIgnore)), { test: 2, code: 2 });
});

// ci-sandbox's tests are Pester: tests/Add.Tests.ps1.
test("Pester's Should assertions and -Skip marks count too", () => {
  const pester = (removed: string, added: string) => `diff --git a/tests/Add.Tests.ps1 b/tests/Add.Tests.ps1
index 1111111..2222222 100644
--- a/tests/Add.Tests.ps1
+++ b/tests/Add.Tests.ps1
@@ -4 +4 @@ Describe 'Add-Number' {
-${removed}
+${added}
`;
  const it = "    It 'adds two numbers' { Add-Number 2 3 | Should -Be 5 }";
  assert.equal(check(pester(it, it.replace('-Be 5', '-Be 6')), silent).length, 1);
  assert.equal(check(pester(it, it.replace("numbers'", "numbers' -" + 'Skip')), silent).length, 1);
});
