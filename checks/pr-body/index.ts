import { runOnPullRequest } from '../lib/action.ts';
import { checkBody } from './rule.ts';

runOnPullRequest((pr) => checkBody(pr.body));
