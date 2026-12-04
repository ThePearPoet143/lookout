import { appendFileSync } from 'node:fs';
import { getInput, readPullRequest, report } from '../lib/action.ts';
import { gitHubApi } from '../lib/github.ts';
import { loadSizeSettings } from '../lib/repo-settings.ts';
import { countLines, EXEMPT_LABEL, isRelease, labelChanges, REVIEW_LABEL, sizeVerdict, type ChangedFile } from './size.ts';

type Branch = { ref: string; sha: string; repo: { full_name: string } | null };
type Event = { number: number; base: Branch; head: Branch };

// Green to red, smallest size first.
const COLORS = ['0e8a16', '5ebd3e', 'fbca04', 'fe7d37', 'd93f0b', 'b60205'];

const pr = readPullRequest() as unknown as Event | undefined;
if (!pr) {
  console.log('::notice::Not a pull request event; nothing to check.');
} else {
  const settings = loadSizeSettings(getInput('repo-settings'));
  const repo = process.env.GITHUB_REPOSITORY ?? '';
  const api = gitHubApi(getInput('token'));
  const call = async (method: string, path: string, body?: unknown, allow: number[] = []) => {
    const res = await api(method, `/repos/${repo}${path}`, body);
    if (res.status >= 300 && !allow.includes(res.status)) throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(res.data)}`);
    return res;
  };

  // The pull request as it is now, for its labels and head.
  const live = (await call('GET', `/pulls/${pr.number}`)).data;
  const current: string[] = live.labels.map((l: { name: string }) => l.name);
  const release = isRelease(pr);
  let lines = 0;
  if (!release) {
    const files: ChangedFile[] = [];
    for (let page = 1; ; page++) {
      const batch = (await call('GET', `/pulls/${pr.number}/files?per_page=100&page=${page}`)).data;
      files.push(...batch);
      if (batch.length < 100) break;
    }
    lines = countLines(files, settings.ignored);
  }
  const verdict = sizeVerdict({ lines, settings, release, exempt: current.includes(EXEMPT_LABEL) });

  // Only the run for the head commit labels, so an older run can't undo a newer one.
  if (live.head.sha !== pr.head.sha) {
    console.log('The pull request has a newer commit; its run sets the labels.');
  } else {
    const { add, remove } = labelChanges(current, verdict);
    const names = Object.keys(settings.sizes);
    for (const name of add) {
      if ((await call('GET', `/labels/${encodeURIComponent(name)}`, undefined, [404])).status !== 404) continue;
      const review = name === REVIEW_LABEL;
      const color = review ? '1d76db' : COLORS[Math.min(names.indexOf(name.slice('size:'.length)), COLORS.length - 1)];
      const description = review ? 'An AI review is needed (the lookout size check)' : 'Changed lines (the lookout size check)';
      await call('POST', '/labels', { name, color, description }, [422]);
    }
    if (add.length > 0) await call('POST', `/issues/${pr.number}/labels`, { labels: add });
    for (const name of remove) await call('DELETE', `/issues/${pr.number}/labels/${encodeURIComponent(name)}`, undefined, [404]);
    console.log(`Labels added: ${add.join(', ') || 'none'}; removed: ${remove.join(', ') || 'none'}.`);
  }

  console.log(verdict.message);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Size check: ${verdict.message}\n`);
  report(verdict.pass ? [] : [verdict.message]);
}
