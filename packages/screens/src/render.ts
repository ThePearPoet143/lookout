// Turns pull requests into plain HTML. Every value from a record is escaped.
// A missing value is muted, with a ? button that holds its reason; main.ts and
// the page's styles show the reason on hover, focus or tap.
import type { Field, GapKind, PullRequestView } from '@lookout/shared-types';

const GAP_LABEL: Record<GapKind, string> = { unknown: 'unknown', 'not-yet': 'not yet', none: 'none' };

export function renderPullRequests(prs: PullRequestView[]): string {
  const items = prs.map((pr) => {
    const checks = pr.checks.known
      ? pr.checks.value.map((c) => `<li>${show(c.name)}: ${show(c.state)}</li>`).join('')
      : `<li>checks: ${show(pr.checks)}</li>`;
    return `<li>${link(pr)} ${show(pr.title)}<ul>${checks}</ul></li>`;
  });
  return `<ul>${items.join('')}</ul>`;
}

// A button can't sit inside a link, so a link wraps only a label with no gaps.
function link(pr: PullRequestView): string {
  const label = `${show(pr.repo.name)} #${show(pr.number)}`;
  if (!pr.url.known) return `${label} link ${show(pr.url)}`;
  const href = escape(pr.url.value);
  if (pr.repo.name.known && pr.number.known) return `<a href="${href}">${label}</a>`;
  return `${label} <a href="${href}">link</a>`;
}

function show<T extends string | number>(field: Field<T>): string {
  if (field.known) return escape(String(field.value));
  return (
    `<span class="gap">${GAP_LABEL[field.gap]}` +
    '<button type="button" class="why" aria-expanded="false">' +
    '<span aria-hidden="true">?</span>' +
    `<span class="reason">${escape(field.reason)}</span>` +
    '</button></span>'
  );
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
