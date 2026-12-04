// Made-up settings for tests, so no test names the org's real values.
import type { Settings } from './settings.ts';

export function fakeSettings(key = 'ABC'): Settings {
  return {
    owner: { githubId: 1001, login: 'some-owner' },
    agents: [{ githubId: 1002, appId: 1003, login: 'some-agents[bot]' }],
    tracker: { name: 'SomeTracker', team: { id: 'team-1', key }, issueLink: 'https://tracker.example/issue/{key}' },
    repos: [{ githubId: 1004, name: 'some-owner/some-repo' }],
  };
}
