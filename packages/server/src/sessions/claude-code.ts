// Reads Claude Code's session files on this machine: one JSONL file per session
// under <config dir>/projects/. Their format is internal to Claude Code and
// changes between versions, so every field is read defensively.
//
// A session opened a pull request when it ran `gh pr create` and that call
// printed the pull request's URL on a line of its own. Mentioning or linking
// the URL is not enough.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentSession, ConversationEntry, PullRequest } from '@lookout/shared-types';
import { hideSecrets } from './hide-secrets.ts';
import type { SessionReader } from './reader.ts';

const MAX_TEXT = 20_000;

type Block = { type?: string; text?: string; id?: string; name?: string; input?: unknown; tool_use_id?: string; content?: unknown };
type Entry = {
  type?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  version?: string;
  cwd?: string;
  gitBranch?: string;
  timestamp?: string;
  message?: { model?: string; content?: string | Block[] };
};

export function claudeCodeReader(options: { root: string; machine: string }): SessionReader {
  return {
    tool: 'Claude Code',
    find(pr) {
      for (const file of sessionFiles(options.root)) {
        const text = readFileSync(file, 'utf8');
        if (!text.includes(pr.url)) continue;
        const entries = parse(text);
        if (opened(entries, pr.url)) return toSession(entries, options.machine);
      }
      return undefined;
    },
  };
}

function* sessionFiles(dir: string): Generator<string> {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names.sort()) {
    const path = join(dir, name);
    const stat = statSync(path, { throwIfNoEntry: false });
    if (stat?.isDirectory()) yield* sessionFiles(path);
    else if (stat?.isFile() && name.endsWith('.jsonl')) yield path;
  }
}

function parse(text: string): Entry[] {
  const entries: Entry[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const value: unknown = JSON.parse(line);
      if (value && typeof value === 'object') entries.push(value as Entry);
    } catch {
      // A torn or unknown line: skip it.
    }
  }
  return entries;
}

const blocks = (entry: Entry): Block[] => (Array.isArray(entry.message?.content) ? entry.message.content : []);

function opened(entries: Entry[], url: string): boolean {
  const creates = new Set<string>();
  for (const entry of entries) {
    for (const block of blocks(entry)) {
      if (block.type === 'tool_use' && block.id && /\bgh\s+pr\s+create\b/.test(command(block.input))) {
        creates.add(block.id);
      }
      if (block.type === 'tool_result' && block.tool_use_id && creates.has(block.tool_use_id)) {
        if (resultText(block.content).split('\n').some((line) => line.trim() === url)) return true;
      }
    }
  }
  return false;
}

function command(input: unknown): string {
  const value = (input as { command?: unknown } | undefined)?.command;
  return typeof value === 'string' ? value : '';
}

function resultText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part: Block) => (part?.type === 'text' && typeof part.text === 'string' ? part.text : `[${part?.type ?? 'unknown'}]`))
    .join('\n');
}

function clip(text: string): string {
  const shown = hideSecrets(text);
  return shown.length > MAX_TEXT ? `${shown.slice(0, MAX_TEXT)}\n… (${shown.length - MAX_TEXT} more characters)` : shown;
}

function toSession(all: Entry[], machine: string): AgentSession {
  const entries = all.filter((e) => !e.isSidechain);
  const first = entries.find((e) => e.version) ?? {};
  const started = entries.find((e) => e.timestamp);
  const models = [
    ...new Set(
      entries
        .filter((e) => e.type === 'assistant')
        .map((e) => e.message?.model)
        .filter((m): m is string => typeof m === 'string' && !m.startsWith('<')),
    ),
  ];

  const conversation: ConversationEntry[] = [];
  const calls = new Map<string, Extract<ConversationEntry, { kind: 'tool' }>>();
  for (const entry of entries) {
    if (entry.type !== 'user' && entry.type !== 'assistant') continue;
    const role = entry.type;
    const content = entry.message?.content;
    if (typeof content === 'string') {
      if (!entry.isMeta && content.trim()) conversation.push({ kind: 'message', role, text: clip(content) });
      continue;
    }
    for (const block of blocks(entry)) {
      if (block.type === 'text' && typeof block.text === 'string' && !entry.isMeta && block.text.trim()) {
        conversation.push({ kind: 'message', role, text: clip(block.text) });
      } else if (block.type === 'tool_use') {
        const call = {
          kind: 'tool' as const,
          name: hideSecrets(block.name ?? 'tool'),
          input: clip(JSON.stringify(block.input ?? {}, null, 2)),
          output: '',
        };
        conversation.push(call);
        if (block.id) calls.set(block.id, call);
      } else if (block.type === 'tool_result' && block.tool_use_id) {
        const call = calls.get(block.tool_use_id);
        if (call) call.output = clip(resultText(block.content));
      }
    }
  }

  return {
    known: true,
    tool: 'Claude Code',
    version: hideSecrets(first.version ?? 'unknown'),
    model: hideSecrets(models.join(', ') || 'unknown'),
    startedIn: hideSecrets(first.cwd ?? 'unknown'),
    branch: hideSecrets(first.gitBranch ?? 'unknown'),
    startedAt: started?.timestamp ?? 'unknown',
    machine: hideSecrets(machine),
    conversation,
  };
}
