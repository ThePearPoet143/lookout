import { getInput, readPullRequest } from '../lib/action.ts';
import { CHECK_NAMES } from '../names.ts';
import { publishReport, renderReport, type CommentsApi, type Needs } from './report.ts';

// The GITHUB_TOKEN's comments are written by this bot user.
const TOKEN_USER = 'github-actions[bot]';

// The REST API, for one pull request in the repository this run is for.
function githubApi(token: string, repo: string, number: number): CommentsApi {
  const base = `${process.env.GITHUB_API_URL ?? 'https://api.github.com'}/repos/${repo}`;
  const call = async (method: string, url: string, body?: unknown) => {
    const response = await fetch(url, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${await response.text()}`);
    return response;
  };
  return {
    async headSha() {
      return (await (await call('GET', `${base}/pulls/${number}`)).json()).head.sha;
    },
    async listComments() {
      const comments = [];
      for (let page = 1; ; page++) {
        const batch = await (await call('GET', `${base}/issues/${number}/comments?per_page=100&page=${page}`)).json();
        comments.push(...batch.map((c: any) => ({ id: c.id, body: c.body ?? '', bot: c.user?.login === TOKEN_USER })));
        if (batch.length < 100) return comments;
      }
    },
    async createComment(body) {
      await call('POST', `${base}/issues/${number}/comments`, { body });
    },
    async updateComment(id, body) {
      await call('PATCH', `${base}/issues/comments/${id}`, { body });
    },
  };
}

const pr = readPullRequest();
if (!pr) {
  console.log('::notice::Not a pull request event; no report.');
} else {
  const needs = JSON.parse(getInput('needs') || '{}') as Needs;
  const body = renderReport(CHECK_NAMES, needs, pr.head.sha);
  const api = githubApi(getInput('token'), process.env.GITHUB_REPOSITORY ?? '', pr.number);
  const outcome = await publishReport(api, pr.head.sha, body);
  console.log(outcome === 'skipped' ? 'The pull request has a newer commit; its run writes the report.' : `Report ${outcome}.`);
  console.log(body);
}
