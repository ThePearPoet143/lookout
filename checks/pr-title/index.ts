import { getInput, runOnPullRequest } from '../lib/action.ts';
import { checkTitle } from './rule.ts';

runOnPullRequest((pr) => checkTitle(pr.title, getInput('issue-prefix')));
