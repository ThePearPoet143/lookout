// Turns pull requests into plain HTML. Every value from a record is escaped.
import type { PullRequest } from '@lookout/shared-types';

export function renderPullRequests(prs: PullRequest[]): string {
  const items = prs.map((pr) => {
    const checks = pr.checks.map((c) => `<li>${escape(c.name)}: ${escape(c.state)}</li>`).join('');
    const link = `<a href="${escape(pr.url)}">${escape(pr.repo.name)} #${pr.number}</a>`;
    return `<li>${link} ${escape(pr.title)}<ul>${checks}</ul></li>`;
  });
  return `<ul>${items.join('')}</ul>`;
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
