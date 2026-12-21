// Org values (owner, agents, issue key, repos) live in settings.json; code reads them only from here.
import { readFileSync } from 'node:fs';

export interface Settings {
  owner: { githubId: number; login: string };
  agents: { githubId: number; appId: number; login: string }[];
  tracker: { name: string; team: { id: string; key: string }; issueLink: string };
  repos: { githubId: number; name: string }[];
}

export function loadSettings(url = new URL('../settings.json', import.meta.url)): Settings {
  const settings = JSON.parse(readFileSync(url, 'utf8')) as Settings;
  if (!/^[A-Z][A-Z0-9]*$/.test(settings.tracker?.team?.key ?? '')) {
    throw new Error('settings.json: tracker.team.key must be the tracker\'s team key, such as ABC.');
  }
  return settings;
}
