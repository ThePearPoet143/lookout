// The size check: counts a pull request's changed lines, leaving out the
// ignored paths, and gives a verdict: its size label, whether an AI review is
// needed, and whether it is too big. A release gets no verdict.
import type { SizeSettings } from '../lib/repo-settings.ts';

export const REVIEW_LABEL = 'needs-ai-review';
export const EXEMPT_LABEL = 'size-exempt';
export const SIZE_PREFIX = 'size:';

export type ChangedFile = { filename: string; additions: number; deletions: number };
export type Verdict = { pass: boolean; label: string | null; review: boolean; message: string };
type Branch = { ref: string; repo: { full_name: string } | null };

// A glob as a regex over the whole path: ** crosses folders, * and ? don't.
// A glob without a slash matches the file name in any folder.
function globRegex(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        i++;
        re += '(?:.*/)?';
      } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${glob.includes('/') ? '' : '(?:.*/)?'}${re}$`);
}

// Added and removed lines in the files no ignored glob matches.
export function countLines(files: ChangedFile[], ignored: string[]): number {
  const globs = ignored.map(globRegex);
  return files
    .filter((f) => !globs.some((g) => g.test(f.filename)))
    .reduce((sum, f) => sum + f.additions + f.deletions, 0);
}

// The biggest size whose start the lines reach.
export function sizeOf(lines: number, sizes: Record<string, number>): string {
  let name = Object.keys(sizes)[0];
  for (const [size, start] of Object.entries(sizes)) if (lines >= start) name = size;
  return name;
}

// A release goes from dev into main in the same repo; dev sized and reviewed its changes.
export function isRelease(pr: { base: Branch; head: Branch }): boolean {
  return pr.base.ref === 'main' && pr.head.ref === 'dev' && !!pr.head.repo && pr.head.repo.full_name === pr.base.repo?.full_name;
}

export function sizeVerdict(input: { lines: number; settings: SizeSettings; release: boolean; exempt: boolean }): Verdict {
  const { lines, settings, release, exempt } = input;
  if (release) return { pass: true, label: null, review: false, message: 'A release from dev: no size verdict; dev sized and reviewed its changes.' };
  const names = Object.keys(settings.sizes);
  const size = sizeOf(lines, settings.sizes);
  const reached = (from: string | null) => from !== null && names.indexOf(size) >= names.indexOf(from);
  const label = `${SIZE_PREFIX}${size}`;
  const review = reached(settings.reviewFrom);
  const big = reached(settings.failFrom);
  const pass = !big || exempt;
  const reviewNote = review ? ` AI review needed (${REVIEW_LABEL}).` : '';
  const message = !pass
    ? `${label}: ${lines} changed lines, ${settings.sizes[size]} or more is too big. Split it, or label it ${EXEMPT_LABEL} and say why in the description.`
    : `${label}: ${lines} changed lines${big ? `, labelled ${EXEMPT_LABEL}` : ''}.${reviewNote}`;
  return { pass, label, review, message };
}

// The labels to add and remove so the pull request shows the verdict. Other labels stay.
export function labelChanges(current: string[], verdict: Verdict): { add: string[]; remove: string[] } {
  if (verdict.label === null) return { add: [], remove: [] };
  const want = [verdict.label, ...(verdict.review ? [REVIEW_LABEL] : [])];
  const ours = (name: string) => name.startsWith(SIZE_PREFIX) || name === REVIEW_LABEL;
  return {
    add: want.filter((name) => !current.includes(name)),
    remove: current.filter((name) => ours(name) && !want.includes(name)),
  };
}
