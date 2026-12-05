import { getInput, runOnPullRequest } from '../lib/action.ts';
import { loadRepoSettings } from '../lib/repo-settings.ts';
import { loadSettings } from '../lib/settings.ts';
import { checkBody } from './rule.ts';

const settings = loadSettings();
const limits = loadRepoSettings(getInput('repo-settings'));
runOnPullRequest((pr, repo) => checkBody(pr.body, settings, limits['pr-body'], { title: pr.title, repo: repo.full_name }));
