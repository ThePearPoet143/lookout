// Finds the links in a repo's Markdown files and source-link comments, and reports
// each that doesn't load: a relative link to a missing file, or a web link that fails.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

export type Link = { file: string; line: number; target: string };

// Fetches a web link: nothing when it loads, otherwise why not.
export type FetchLink = (url: string) => Promise<string | undefined>;

const SKIPPED_DIRS = new Set(['node_modules', '.git', 'dist']);
const SOURCE = /\.(md|ts|ya?ml)$/;

// Markdown links outside code blocks; elsewhere, comments that are only a link.
export function linksIn(text: string, file: string): Link[] {
  const links: Link[] = [];
  let fenced = false;
  text.split('\n').forEach((lineText, i) => {
    const line = i + 1;
    if (file.endsWith('.md')) {
      if (/^\s*(```|~~~)/.test(lineText)) fenced = !fenced;
      if (fenced) return;
      const outsideCode = lineText.replace(/`[^`]*`/g, '');
      for (const m of outsideCode.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) links.push({ file, line, target: m[1] });
    } else {
      const m = lineText.match(/^\s*(?:\/\/|#)\s*(https?:\/\/\S+)\s*$/);
      if (m) links.push({ file, line, target: m[1] });
    }
  });
  return links;
}

// The files to read, relative to the root.
export function sourceFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) walk(join(dir, entry.name));
      } else if (SOURCE.test(entry.name)) files.push(relative(root, join(dir, entry.name)));
    }
  };
  walk(root);
  return files;
}

export async function checkLinks(root: string, fetchLink: FetchLink): Promise<{ read: number; problems: string[] }> {
  const links = sourceFiles(root).flatMap((file) => linksIn(readFileSync(join(root, file), 'utf8'), file));
  const fetched = new Map<string, Promise<string | undefined>>();
  const problems: string[] = [];
  for (const link of links) {
    const { target } = link;
    let problem: string | undefined;
    if (/^https?:\/\//.test(target)) {
      const url = target.replace(/#.*$/, '');
      if (!fetched.has(url)) fetched.set(url, fetchLink(url));
      problem = await fetched.get(url);
    } else if (!/^(#|mailto:)/.test(target)) {
      const path = decodeURIComponent(target.replace(/[#?].*$/, ''));
      if (!existsSync(join(root, dirname(link.file), path))) problem = 'no such file';
    }
    if (problem) problems.push(`${link.file}:${link.line}: ${target}: ${problem}`);
  }
  return { read: links.length, problems };
}

// Loads a web link, trying three times, five seconds apart.
export async function fetchLink(url: string): Promise<string | undefined> {
  let problem = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30_000) });
      await response.body?.cancel();
      if (response.ok) return undefined;
      problem = `HTTP ${response.status}`;
    } catch (error) {
      problem = (error as Error).message;
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 5_000));
  }
  return `${problem} (after 3 tries)`;
}
