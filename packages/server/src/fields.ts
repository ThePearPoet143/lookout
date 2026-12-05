// Turns a saved record into what the server sends: each field a value with its
// source, or a gap with its kind and reason. Nothing is filled in by guessing.
//
// A field the record leaves out is unknown. An empty list of checks is none.
// A record may name fields that will be recorded later, each with a note:
//   "notYet": { "checks": "the checks start when the workflow runs" }
import type { CheckState, CheckView, Field, PullRequestView } from '@lookout/shared-types';

const STATES: readonly CheckState[] = ['passed', 'failed', 'pending', 'skipped'];

type Obj = Record<string, unknown>;

const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;
const isText = (value: unknown): value is string => typeof value === 'string';
const isState = (value: unknown): value is CheckState => STATES.includes(value as CheckState);

export function toView(file: string, record: unknown): PullRequestView {
  const pr = isObj(record) ? record : {};
  const notYet = isObj(pr.notYet) ? pr.notYet : {};
  const repo = isObj(pr.repo) ? pr.repo : {};

  function field<T>(path: string, value: unknown, valid: (v: unknown) => v is T, what: string): Field<T> {
    if (valid(value)) return { known: true, value, source: { kind: 'saved-record', file, field: path } };
    if (value === undefined || value === null) {
      const note = notYet[path];
      if (isText(note)) return { known: false, gap: 'not-yet', reason: `${capital(what)} is not recorded yet: ${note}` };
      return { known: false, gap: 'unknown', reason: `Nothing records ${what}: ${file} leaves it out.` };
    }
    return { known: false, gap: 'unknown', reason: `Nothing readable records ${what}: ${file} has something else there.` };
  }

  const check = (value: unknown, i: number): CheckView => {
    const c = isObj(value) ? value : {};
    return {
      name: field(`checks[${i}].name`, c.name, isText, "this check's name"),
      state: field(`checks[${i}].state`, c.state, isState, "this check's state"),
    };
  };

  const checks = field('checks', pr.checks, Array.isArray, "this pull request's checks");

  return {
    githubId: field('githubId', pr.githubId, isId, "this pull request's GitHub ID"),
    repo: {
      githubId: field('repo.githubId', repo.githubId, isId, "the repository's GitHub ID"),
      name: field('repo.name', repo.name, isText, "the repository's name"),
    },
    number: field('number', pr.number, isId, "this pull request's number"),
    title: field('title', pr.title, isText, "this pull request's title"),
    url: field('url', pr.url, isText, "this pull request's link"),
    checks: !checks.known
      ? checks
      : checks.value.length === 0
        ? { known: false, gap: 'none', reason: `${file} records zero checks for this pull request.` }
        : { ...checks, value: (checks.value as unknown[]).map(check) },
  };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
