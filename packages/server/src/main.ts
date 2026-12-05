// Serves the saved records on http://127.0.0.1:8787 (PORT to change it), each
// with the agent session that opened it, read from this machine's session files.
import { homedir, hostname } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { readRecords } from './records.ts';
import { claudeCodeReader } from './sessions/claude-code.ts';
import { findSession } from './sessions/reader.ts';

const port = Number(process.env.PORT ?? 8787);
const readers = [
  claudeCodeReader({
    root: join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'projects'),
    machine: hostname(),
  }),
];
const prs = readRecords(new URL('../records/', import.meta.url)).map((pr) => ({
  ...pr,
  session: findSession(pr, readers),
}));

createApp(prs).listen(port, '127.0.0.1', () => {
  console.log(`lookout server: ${prs.length} saved pull requests on http://127.0.0.1:${port}`);
});
