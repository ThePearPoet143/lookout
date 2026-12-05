// The page: asks the server for the pull requests and lists them.
import type { PullRequestView } from '@lookout/shared-types';
import { renderPullRequests } from './render.ts';

const root = document.querySelector('#pull-requests')!;

fetch('/api/pull-requests')
  .then((res) => {
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    return res.json() as Promise<PullRequestView[]>;
  })
  .then((prs) => {
    root.innerHTML = renderPullRequests(prs);
  })
  .catch((error: Error) => {
    root.textContent = `Could not load the pull requests: ${error.message}`;
  });

// A tap on a gap's ? opens its reason, and a second tap closes it. Hover and
// keyboard focus show it through the page's styles; Escape closes any open one.
const why = (target: EventTarget | null) => (target instanceof Element ? target.closest('button.why') : null);

function closeAll(except?: Element) {
  for (const button of root.querySelectorAll('button.why[aria-expanded="true"]')) {
    if (button !== except) button.setAttribute('aria-expanded', 'false');
  }
}

document.addEventListener('click', (event) => {
  const button = why(event.target);
  closeAll(button ?? undefined);
  if (button) button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAll();
});
