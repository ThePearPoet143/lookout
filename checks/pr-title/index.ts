import { runOnPullRequest } from '../lib/action.ts';
import { loadSettings } from '../lib/settings.ts';
import { checkTitle } from './rule.ts';

const settings = loadSettings();
runOnPullRequest((pr) => checkTitle(pr.title, settings));
