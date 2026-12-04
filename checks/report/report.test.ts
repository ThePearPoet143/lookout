import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARKER, publishReport, renderReport, type Comment, type CommentsApi, type Needs } from './report.ts';

const needs: Needs = {
  'pr-title': { result: 'success', outputs: {} },
  'pr-body': { result: 'failure', outputs: { 'first-line': 'The description has no Scope section.' } },
};

test('the report lists every check with its result, and a failure with its first line', () => {
  const body = renderReport(['pr-title', 'pr-body'], needs, 'abc1234');
  assert.ok(body.startsWith(MARKER));
  assert.match(body, /\| pr-title \| passed \| {2}\|/);
  assert.match(body, /\| pr-body \| failed \| The description has no Scope section\. \|/);
  assert.match(body, /abc1234/);
});

test('a check added to the names shows up without other changes', () => {
  const body = renderReport(['pr-title', 'pr-body', 'new-check'], { ...needs, 'new-check': { result: 'skipped', outputs: {} } }, 'abc1234');
  assert.match(body, /\| new-check \| skipped \|/);
});

test('a listed check the report did not wait for shows as not run', () => {
  const body = renderReport(['pr-title', 'pr-body', 'missing'], needs, 'abc1234');
  assert.match(body, /\| missing \| not run \|/);
});

test('a failure with no first line points to the job log, and pipes cannot break the table', () => {
  const body = renderReport(['a', 'b'], {
    a: { result: 'failure', outputs: {} },
    b: { result: 'failure', outputs: { 'first-line': 'x | y' } },
  }, 'abc1234');
  assert.match(body, /\| a \| failed \| See the job log\. \|/);
  assert.match(body, /\| b \| failed \| x \\\| y \|/);
});

// A pull request's comments, kept in memory.
function fakeApi(headSha: string, comments: Comment[] = []) {
  let nextId = 100;
  const api = {
    comments,
    async headSha() { return headSha; },
    async listComments() { return api.comments; },
    async createComment(body: string) { api.comments.push({ id: nextId++, body, bot: true }); },
    async updateComment(id: number, body: string) {
      api.comments = api.comments.map((c) => (c.id === id ? { ...c, body } : c));
    },
  };
  return api satisfies CommentsApi;
}

test('the first run adds one report comment; later runs update it in place', async () => {
  const api = fakeApi('sha1', [{ id: 1, body: 'a person wrote this', bot: false }]);
  assert.equal(await publishReport(api, 'sha1', `${MARKER}\nfirst`), 'created');
  assert.equal(await publishReport(api, 'sha1', `${MARKER}\nsecond`), 'updated');
  const reports = api.comments.filter((c) => c.body.startsWith(MARKER));
  assert.equal(reports.length, 1);
  assert.equal(reports[0].body, `${MARKER}\nsecond`);
  assert.equal(api.comments[0].body, 'a person wrote this');
});

test("a comment with the marker that the bot did not write is left alone", async () => {
  const api = fakeApi('sha1', [{ id: 1, body: `${MARKER}\nfake`, bot: false }]);
  assert.equal(await publishReport(api, 'sha1', `${MARKER}\nreal`), 'created');
  assert.equal(api.comments[0].body, `${MARKER}\nfake`);
});

test('a run for an older commit does not overwrite the report', async () => {
  const api = fakeApi('sha2', [{ id: 1, body: `${MARKER}\nfor sha2`, bot: true }]);
  assert.equal(await publishReport(api, 'sha1', `${MARKER}\nfor sha1`), 'skipped');
  assert.equal(api.comments[0].body, `${MARKER}\nfor sha2`);
});
