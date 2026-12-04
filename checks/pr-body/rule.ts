import { DEFAULT_LIMITS, type Limits } from '../lib/repo-settings.ts';

const SECTIONS = ['Problem', 'Change', 'Scope', 'Verification'];
// The last line names the model and the tool: "🤖 Some Model 1 · Some Tool".
const LAST_LINE = /^🤖 \S.* · \S.*$/u;

// A description has the four sections in order, Problem and Change together at
// most maxWords words, a "Not checked:" line under Verification, and a last
// line naming the model and the tool.
export function checkBody(body: string | null, limits: Limits['pr-body'] = DEFAULT_LIMITS['pr-body']): string[] {
  const text = (body ?? '').replace(/\r\n/g, '\n');
  const headings = [...text.matchAll(/^## (.+?)\s*$/gm)].map((m) => ({ name: m[1], at: m.index, end: m.index + m[0].length }));
  const found = headings.map((h) => h.name).filter((name) => SECTIONS.includes(name));
  if (found.join() !== SECTIONS.join()) {
    return [`The description needs the sections ${SECTIONS.map((s) => `"## ${s}"`).join(', ')}, once each, in that order.`];
  }

  const section = (name: string): string => {
    const i = headings.findIndex((h) => h.name === name);
    return text.slice(headings[i].end, headings[i + 1]?.at ?? text.length);
  };

  const problems: string[] = [];
  const words = (section('Problem') + ' ' + section('Change')).split(/\s+/).filter(Boolean).length;
  if (words > limits.maxWords) {
    problems.push(`Problem and Change together are ${words} words; the most is ${limits.maxWords}.`);
  }
  if (!/^\s*[-*] Not checked:/m.test(section('Verification'))) {
    problems.push('Verification needs a "- Not checked:" line.');
  }
  const lastLine = text.trimEnd().split('\n').at(-1)?.trim() ?? '';
  if (!LAST_LINE.test(lastLine)) {
    problems.push('The last line must name the model and the tool, like "🤖 Some Model 1 · Some Tool".');
  }
  return problems;
}
