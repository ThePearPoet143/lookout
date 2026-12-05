// The shapes the server and the screens share. Types only: nothing here runs.

export type CheckState = 'passed' | 'failed' | 'pending' | 'skipped';

export type Check = {
  name: string;
  state: CheckState;
};

// GitHub's numeric IDs identify a pull request and its repository; names and
// numbers are labels only.
export type Repo = {
  githubId: number;
  name: string;
};

export type PullRequest = {
  githubId: number;
  repo: Repo;
  number: number;
  title: string;
  url: string;
  checks: Check[];
  // Added by the server at runtime from the agent tool's session files; never saved in a record.
  session?: AgentSession;
};

// One step of an agent's conversation: a message, or a tool call with what it
// was given and what it gave back. Secrets are already hidden.
export type ConversationEntry =
  | { kind: 'message'; role: 'user' | 'assistant'; text: string }
  | { kind: 'tool'; name: string; input: string; output: string };

// The agent session that opened a pull request, or why it isn't known.
export type AgentSession =
  | {
      known: true;
      tool: string;
      version: string;
      model: string;
      startedIn: string;
      branch: string;
      startedAt: string;
      machine: string;
      conversation: ConversationEntry[];
    }
  | { known: false; reason: string };
