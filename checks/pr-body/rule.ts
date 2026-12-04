const SECTIONS = ['Problem', 'Change', 'Scope', 'Verification'];
const MAX_PROBLEM_AND_CHANGE_WORDS = 120;

// A description has the four sections in order, Problem and Change together at
// most 120 words, and a "Not checked:" line under Verification.
export function checkBody(body: string | null): string[] {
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
  if (words > MAX_PROBLEM_AND_CHANGE_WORDS) {
    problems.push(`Problem and Change together are ${words} words; the most is ${MAX_PROBLEM_AND_CHANGE_WORDS}.`);
  }
  if (!/^\s*[-*] Not checked:/m.test(section('Verification'))) {
    problems.push('Verification needs a "- Not checked:" line.');
  }
  return problems;
}
