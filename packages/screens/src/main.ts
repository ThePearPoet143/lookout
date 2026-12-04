// The page: asks the server for the pull requests and lists them.
import type { PullRequest } from '@lookout/shared-types';
import { renderPullRequests } from './render.ts';

const root = document.querySelector('#pull-requests')!;

fetch('/api/pull-requests')
  .then((res) => {
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    return res.json() as Promise<PullRequest[]>;
  })
  .then((prs) => {
    root.innerHTML = renderPullRequests(prs);
  })
  .catch((error: Error) => {
    root.textContent = `Could not load the pull requests: ${error.message}`;
  });
