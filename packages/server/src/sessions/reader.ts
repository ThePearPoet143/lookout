// One reader per agent tool. Each looks for the session that opened a pull
// request in that tool's own files on this machine; the first that finds it wins.
import type { AgentSession, PullRequest } from '@lookout/shared-types';

export interface SessionReader {
  readonly tool: string;
  // The session that opened `pr`, or undefined when this tool has none for it.
  find(pr: PullRequest): AgentSession | undefined;
}

export function findSession(pr: PullRequest, readers: SessionReader[]): AgentSession {
  for (const reader of readers) {
    const session = reader.find(pr);
    if (session) return session;
  }
  const tools = readers.map((r) => r.tool).join(' or ');
  return {
    known: false,
    reason:
      `No ${tools} session on this machine opened this pull request. ` +
      "It may have run on another machine, or in a tool lookout can't read yet.",
  };
}
