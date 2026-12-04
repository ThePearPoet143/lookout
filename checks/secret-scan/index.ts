import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { getInput, readPullRequest, report } from '../lib/action.ts';
import { describeFindings, installGitleaks, scanPullRequest } from './scan.ts';

type Refs = { base: { sha: string }; head: { sha: string } };
const pr = readPullRequest() as unknown as Refs | undefined;
if (!pr) {
  console.log('::notice::Not a pull request event; nothing to check.');
} else {
  const gitleaks = await installGitleaks(process.env.RUNNER_TEMP ?? tmpdir());
  const repo = resolve(getInput('path') || '.');
  const { findings } = await scanPullRequest({ gitleaks, repo, base: pr.base.sha, head: pr.head.sha });
  report(describeFindings(findings));
}
