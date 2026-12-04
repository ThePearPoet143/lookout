// The org's values, read from settings.json at the root of lookout. Records are
// kept by GitHub's and the tracker's IDs; logins, names and keys are labels.
import { readFileSync } from 'node:fs';

export type GitHubUser = { githubId: number; login: string };
export type Agent = GitHubUser & { appId: number };
// ownChecks: checks the repo's own workflows run, required by their full names
// in its rule sets on top of the listed checks.
export type Repo = { githubId: number; name: string; ownChecks?: string[] };
export type Tracker = {
  name: string;
  team: { id: string; key: string };
  issueLink: string;
};
export type Settings = { owner: GitHubUser; agents: Agent[]; tracker: Tracker; repos: Repo[] };

export const SETTINGS_URL = new URL('../../settings.json', import.meta.url);

export function loadSettings(url: URL = SETTINGS_URL): Settings {
  return parseSettings(JSON.parse(readFileSync(url, 'utf8')));
}

// Checks the shape and returns the settings, or throws naming the first bad field.
export function parseSettings(value: unknown): Settings {
  const s = value as Settings;
  const fail = (field: string, want: string): never => {
    throw new Error(`settings.json: ${field} must be ${want}.`);
  };
  const id = (v: unknown, field: string) => (Number.isInteger(v) && (v as number) > 0) || fail(field, 'a positive whole number');
  const text = (v: unknown, field: string) => (typeof v === 'string' && v.trim() !== '') || fail(field, 'a non-empty string');
  const list = (v: unknown, field: string) => (Array.isArray(v) && v.length > 0) || fail(field, 'a non-empty list');

  if (typeof s !== 'object' || s === null) fail('the file', 'an object');
  id(s.owner?.githubId, 'owner.githubId');
  text(s.owner?.login, 'owner.login');
  list(s.agents, 'agents');
  s.agents.forEach((a, i) => {
    id(a?.githubId, `agents[${i}].githubId`);
    id(a?.appId, `agents[${i}].appId`);
    text(a?.login, `agents[${i}].login`);
  });
  text(s.tracker?.name, 'tracker.name');
  text(s.tracker?.team?.id, 'tracker.team.id');
  if (!/^[A-Z][A-Z0-9]*$/.test(s.tracker?.team?.key ?? '')) fail('tracker.team.key', 'upper-case letters and digits, like ABC');
  if (!/^https:\/\/\S*\{key\}/.test(s.tracker?.issueLink ?? '')) fail('tracker.issueLink', 'an https link with {key} in it');
  list(s.repos, 'repos');
  s.repos.forEach((r, i) => {
    id(r?.githubId, `repos[${i}].githubId`);
    if (!/^[\w.-]+\/[\w.-]+$/.test(r?.name ?? '')) fail(`repos[${i}].name`, 'owner/name');
    if (r.ownChecks !== undefined && !(Array.isArray(r.ownChecks) && r.ownChecks.length > 0
      && r.ownChecks.every((c) => typeof c === 'string' && c.trim() !== ''))) {
      fail(`repos[${i}].ownChecks`, 'a non-empty list of check names');
    }
  });
  return s;
}

// The link to an issue, from its key, like ABC-12.
export function issueLink(settings: Settings, key: string): string {
  return settings.tracker.issueLink.replace('{key}', key);
}
