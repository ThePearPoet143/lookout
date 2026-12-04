import { getInput, runOnPullRequest } from '../lib/action.ts';
import { loadRepoSettings } from '../lib/repo-settings.ts';
import { loadSettings } from '../lib/settings.ts';
import { checkTitle } from './rule.ts';

const settings = loadSettings();
const limits = loadRepoSettings(getInput('repo-settings'));
runOnPullRequest((pr) => checkTitle(pr.title, settings, limits['pr-title']));
