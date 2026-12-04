import { getInput, runOnPullRequest } from '../lib/action.ts';
import { loadRepoSettings } from '../lib/repo-settings.ts';
import { checkBody } from './rule.ts';

const limits = loadRepoSettings(getInput('repo-settings'));
runOnPullRequest((pr) => checkBody(pr.body, limits['pr-body'], pr.title));
