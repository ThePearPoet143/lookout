// Turns pull requests into plain HTML. Every value from a record is escaped.
import type { Check, PullRequest } from '@lookout/shared-types';

const PENDING = { running: 'running', 'not-reported': "hasn't reported on this commit" };

export function renderPullRequests(prs: PullRequest[]): string {
  const items = prs.map((pr) => {
    // Required checks first, each group in the record's order.
    const ordered = [...pr.checks.filter((c) => c.required), ...pr.checks.filter((c) => !c.required)];
    const checks = ordered.map((c) => `<li>${renderCheck(c)}</li>`).join('');
    const link = `<a href="${escape(pr.url)}">${escape(pr.repo.name)} #${pr.number}</a>`;
    const extra = [renderReviews(pr), renderMerge(pr)].filter(Boolean).map((line) => `<p>${line}</p>`).join('');
    return `<li>${link} ${escape(pr.title)}<ul>${checks}</ul>${extra}</li>`;
  });
  return `<ul>${items.join('')}</ul>`;
}

function renderCheck(c: Check): string {
  let text = `${escape(c.name)}${c.required ? ' (required)' : ''}: ${escape(c.state)}`;
  if (c.state === 'failed' && c.firstLine) text += `: ${escape(c.firstLine)}`;
  if (c.state === 'pending' && c.pending) text += `: ${escape(PENDING[c.pending])}`;
  return text;
}

function renderReviews(pr: PullRequest): string {
  if (!pr.reviews?.length) return '';
  const reviews = pr.reviews.map(
    (r) => `${escape(r.author)} ${escape(r.state)}${r.kind === 'review:ai' ? ' (review:ai)' : ''}`,
  );
  return `Reviews: ${reviews.join('; ')}`;
}

function renderMerge(pr: PullRequest): string {
  if (pr.state === 'closed') return 'Closed without merging';
  if (pr.state !== 'merged' || !pr.merge) return '';
  const by = pr.merge.autoMerge ? 'auto-merge' : escape(pr.merge.by);
  return `Merged by ${by}${pr.merge.bypassed ? ', bypassing the rule set' : ''}`;
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
