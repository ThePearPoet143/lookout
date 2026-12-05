import { readFileSync } from 'node:fs';
import { getInput } from '../lib/action.ts';
import { gitHubApi } from '../lib/github.ts';
import { loadSettings } from '../lib/settings.ts';
import { CONTEXT, reviewers, reviewStatus, type ReviewComment } from './review.ts';

const api = gitHubApi(getInput('token'));
const repo = `/repos/${process.env.GITHUB_REPOSITORY}`;

async function get(path: string): Promise<any> {
  const { status, data } = await api('GET', path);
  if (status !== 200) throw new Error(`GET ${path}: ${status} ${JSON.stringify(data)}`);
  return data;
}

// Every page of a list; GitHub gives at most 100 items a page.
async function all(path: string): Promise<any[]> {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await get(`${path}?per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

// The pull request this run is for: a pull_request event, or a comment on a pull request.
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
const number: number | undefined = event.pull_request?.number ?? (event.issue?.pull_request ? event.issue.number : undefined);
if (!number) {
  console.log('::notice::Not a pull request or a comment on one; no review status.');
} else {
  const pr = await get(`${repo}/pulls/${number}`);
  const commits = await all(`${repo}/pulls/${number}/commits`);
  const head = commits.find((c) => c.sha === pr.head.sha);
  const comments: ReviewComment[] = (await all(`${repo}/issues/${number}/comments`)).map((c) => ({
    authorId: c.user?.id,
    body: c.body ?? '',
    updatedAt: c.updated_at,
    url: c.html_url,
  }));
  const status = reviewStatus({
    comments,
    reviewers: reviewers(loadSettings()),
    headCommittedAt: head?.commit.committer.date ?? new Date().toISOString(),
    commits: commits.map((c) => c.sha),
  });
  const { status: code, data } = await api('POST', `${repo}/statuses/${pr.head.sha}`, {
    state: status.state,
    description: status.description,
    context: CONTEXT,
    target_url: status.url,
  });
  if (code !== 201) throw new Error(`Setting ${CONTEXT} on ${pr.head.sha}: ${code} ${JSON.stringify(data)}`);
  console.log(`${CONTEXT} on #${number} at ${pr.head.sha}: ${status.state}. ${status.description}`);
}
