// Turns pull requests into plain HTML. Every value from a record is escaped.
import type { AgentSession, ConversationEntry, PullRequest } from '@lookout/shared-types';

export function renderPullRequests(prs: PullRequest[]): string {
  const items = prs.map((pr) => {
    const checks = pr.checks.map((c) => `<li>${escape(c.name)}: ${escape(c.state)}</li>`).join('');
    const link = `<a href="${escape(pr.url)}">${escape(pr.repo.name)} #${pr.number}</a>`;
    const session = pr.session ? renderSession(pr.session) : '';
    return `<li>${link} ${escape(pr.title)}<ul>${checks}</ul>${session}</li>`;
  });
  return `<ul>${items.join('')}</ul>`;
}

// Who ran the pull request, then its conversation, collapsed. Each tool call is
// collapsed too, and opens to its input and output.
function renderSession(session: AgentSession): string {
  if (!session.known) return `<p>Agent: unknown. ${escape(session.reason)}</p>`;
  const who =
    `<p>Agent: ${escape(session.tool)} ${escape(session.version)}, model ${escape(session.model)}. ` +
    `Started in ${escape(session.startedIn)} on ${escape(session.branch)}, ${escape(session.startedAt)}, ` +
    `on ${escape(session.machine)}.</p>`;
  const entries = session.conversation.map((entry) => `<li>${renderEntry(entry)}</li>`).join('');
  const count = session.conversation.length;
  return `${who}<details><summary>Conversation (${count} ${count === 1 ? 'entry' : 'entries'})</summary><ol>${entries}</ol></details>`;
}

function renderEntry(entry: ConversationEntry): string {
  if (entry.kind === 'message') return `<b>${escape(entry.role)}</b>: <pre>${escape(entry.text)}</pre>`;
  return `<details><summary>${escape(entry.name)}</summary><pre>${escape(entry.input)}</pre><pre>${escape(entry.output)}</pre></details>`;
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
