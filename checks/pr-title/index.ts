import { getInput, runOnPullRequest } from '../lib/action.ts';
import { loadRepoSettings } from '../lib/repo-settings.ts';
import { checkTitle } from './rule.ts';

const limits = loadRepoSettings(getInput('repo-settings'));
runOnPullRequest((pr) => checkTitle(pr.title, limits['pr-title']));
