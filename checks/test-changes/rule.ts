// A pull request that weakens its tests says why. Three kinds of change need a
// reason in the description's "## Tests" section:
//   - deleting a test file,
//   - adding a skip, todo or coverage-ignore mark,
//   - removing or changing an assertion in a test file that already existed;
//     an assertion moved, re-indented or wrapped as it was doesn't count.
// The reason is a line in "## Tests" that names the file (its path or its file
// name) and says why, in at least three more words. One line covers every such
// change in that file.

export type FileChange = {
  path: string;
  status: 'added' | 'deleted' | 'modified' | 'renamed';
  added: string[];
  removed: string[];
};

// Test files: in a test, tests or __tests__ folder; named *.test.*, *.spec.*,
// *_test.* or *-spec.*; or Python's test_*.py.
const TEST_FILE = /(^|\/)(__tests__|tests?)\/|[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+\.py$/;

// Skip and todo marks, looked for in test files: node:test, Jest, Vitest and
// Mocha's .skip/.todo and x-prefixed forms, node:test's { skip: … } option,
// pytest, unittest, Go, and Pester's -Skip and -Pending.
const SKIP_MARK =
  /\b(?:it|test|describe|suite|context)\.(?:skip|todo)\b|\bx(?:it|test|describe)\s*\(|\{[^}]*\b(?:skip|todo)\s*:|\bt\.(?:skip|todo|Skip|SkipNow|Skipf)\s*\(|@pytest\.mark\.(?:skip|skipif|xfail)\b|@unittest\.skip|\b(?:It|Context|Describe)\b.*\s-(?:Skip|Pending)\b/;

// Coverage-ignore marks, looked for in every file: istanbul, c8 and v8
// comments, coverage.py's pragma, and lcov's exclusion markers.
const COVERAGE_MARK = /\b(?:istanbul|c8|v8)\s+ignore\b|\bpragma:\s*no\s*cover\b|\bLCOV_EXCL/i;

// An assertion line: assert(…), assert.x(…), Python's assert statement,
// expect(…), .should, a matcher like .toBe(…), or Pester's Should -Be.
const ASSERTION = /\bassert(?:\.\w+)?\s*\(|^\s*assert\s|\bexpect\s*\(|\.should\b|\.to[A-Z]\w*\s*\(|\bself\.assert\w*\s*\(|\bShould\s+-\w/;

export function isTestFile(path: string): boolean {
  return TEST_FILE.test(path);
}

// Reads `git diff --unified=0` output: each file's path, whether it was added,
// deleted, renamed or modified, and its added and removed lines.
export function parseDiff(diff: string): FileChange[] {
  const chunks = diff.replace(/\r\n/g, '\n').split(/^diff --git /m).slice(1);
  return chunks.map((chunk) => {
    const lines = chunk.split('\n');
    const file: FileChange = { path: '', status: 'modified', added: [], removed: [] };
    let from = '';
    let to = '';
    let inHunk = false;
    for (const line of lines) {
      if (!inHunk) {
        if (line.startsWith('deleted file mode')) file.status = 'deleted';
        else if (line.startsWith('new file mode')) file.status = 'added';
        else if (line.startsWith('rename from ')) file.status = 'renamed';
        else if (line.startsWith('rename to ')) to = unquote(line.slice('rename to '.length));
        else if (line.startsWith('--- a/')) from = unquote(line.slice(6));
        else if (line.startsWith('+++ b/')) to = unquote(line.slice(6));
        else if (line.startsWith('@@')) inHunk = true;
        continue;
      }
      if (line.startsWith('+')) file.added.push(line.slice(1));
      else if (line.startsWith('-')) file.removed.push(line.slice(1));
    }
    // A file with no content change, like a mode change, names itself only in the header.
    file.path = to || from || unquote(lines[0].split(' b/').slice(1).join(' b/'));
    return file;
  });
}

function unquote(path: string): string {
  const bare = path.replace(/\t.*$/, '');
  return bare.startsWith('"') && bare.endsWith('"') ? bare.slice(1, -1) : bare;
}

// What in this file needs a reason, in plain words.
export function needsReason(file: FileChange): string[] {
  const test = isTestFile(file.path);
  const found: string[] = [];
  if (test && file.status === 'deleted') return ['deletes a test file'];
  if (test && file.added.some((l) => SKIP_MARK.test(l))) found.push('adds a skip or todo mark');
  if (file.added.some((l) => COVERAGE_MARK.test(l))) found.push('adds a coverage-ignore mark');
  if (test && file.status !== 'added' && file.removed.some((l) => assertionGone(l, file.added))) {
    found.push('changes or removes an assertion');
  }
  return found;
}

// A removed line's assertion is gone unless an added line still holds it as it
// was, from the assertion to the end of the line: moved, re-indented or wrapped.
function assertionGone(removed: string, added: string[]): boolean {
  const at = removed.search(ASSERTION);
  if (at < 0) return false;
  const assertion = removed.slice(at).trim();
  return !added.some((line) => line.includes(assertion));
}

// How many lines the pull request adds or removes in test files and in every other file.
export function countLines(files: FileChange[]): { test: number; code: number } {
  const counts = { test: 0, code: 0 };
  for (const file of files) counts[isTestFile(file.path) ? 'test' : 'code'] += file.added.length + file.removed.length;
  return counts;
}

// One problem per file that needs a reason and has none in "## Tests".
export function checkTestChanges(files: FileChange[], body: string | null): string[] {
  const lines = testsSection(body ?? '');
  const problems: string[] = [];
  for (const file of files) {
    const found = needsReason(file);
    if (found.length === 0) continue;
    const name = file.path.split('/').pop() ?? file.path;
    if (lines.some((line) => givesReason(line, file.path, name))) continue;
    problems.push(`${file.path}: ${found.join(', and ')}. "## Tests" needs a line naming ${name} and saying why.`);
  }
  return problems;
}

// The lines of "## Tests", without HTML comments such as the template's prompts.
function testsSection(body: string): string[] {
  const text = body.replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const start = text.search(/^## Tests\s*$/m);
  if (start < 0) return [];
  const rest = text.slice(start).split('\n').slice(1);
  const end = rest.findIndex((line) => /^## /.test(line));
  return end < 0 ? rest : rest.slice(0, end);
}

function givesReason(line: string, path: string, name: string): boolean {
  let named = false;
  let rest = line;
  for (const label of [path, name]) {
    const pattern = new RegExp(`(^|[^\\w.-])${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-]|\\.\\w)`, 'g');
    if (pattern.test(rest)) {
      named = true;
      rest = rest.replace(pattern, '$1');
    }
  }
  return named && (rest.match(/[A-Za-z]{2,}/g) ?? []).length >= 3;
}
