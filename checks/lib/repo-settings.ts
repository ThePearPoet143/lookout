// The calling repo's own limits for the text checks, from its settings file:
// pr-title.maxLength for the title, pr-body.maxWords for the opening paragraph.
// core.yml checks the file out at the pull request's base commit, so a pull
// request can't loosen the limits it is checked against.
import { existsSync, readFileSync } from 'node:fs';

export const REPO_SETTINGS_PATH = '.github/lookout.json';

export type Limits = { 'pr-title': { maxLength: number }; 'pr-body': { maxWords: number } };

export const DEFAULT_LIMITS: Limits = { 'pr-title': { maxLength: 72 }, 'pr-body': { maxWords: 80 } };

// The file's limits over the defaults; the defaults alone when there is no file.
export function loadRepoSettings(path: string): Limits {
  if (!path || !existsSync(path)) return DEFAULT_LIMITS;
  const file = JSON.parse(readFileSync(path, 'utf8')) ?? {};
  const limit = (check: keyof Limits, field: string): number => {
    const value = file[check]?.[field] ?? (DEFAULT_LIMITS[check] as Record<string, number>)[field];
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(`${REPO_SETTINGS_PATH}: ${check}.${field} must be a positive whole number.`);
    }
    return value;
  };
  return { 'pr-title': { maxLength: limit('pr-title', 'maxLength') }, 'pr-body': { maxWords: limit('pr-body', 'maxWords') } };
}

// The size check's settings. sizes maps each size's name to the changed lines it
// starts at, smallest first, from 0; the label is size:<name>. reviewFrom and
// failFrom name the size from which an AI review is needed and the check fails;
// null means never. ignored lists paths left out of the count, as globs: a glob
// without a slash matches the file name in any folder. A repo's list replaces
// the defaults.
export type SizeSettings = { sizes: Record<string, number>; reviewFrom: string | null; failFrom: string | null; ignored: string[] };

export const DEFAULT_SIZE: SizeSettings = {
  sizes: { XS: 0, S: 10, M: 30, L: 100, XL: 500, XXL: 1000 },
  reviewFrom: 'M',
  failFrom: null,
  ignored: [
    'pnpm-lock.yaml', 'package-lock.json', '*.lock', 'go.sum',
    'dist/**', 'build/**', 'vendor/**', 'node_modules/**', '*.min.js', '*.generated.*',
  ],
};

// The file's size settings over the defaults; the defaults alone when there is no file.
export function loadSizeSettings(path: string): SizeSettings {
  if (!path || !existsSync(path)) return DEFAULT_SIZE;
  const file = (JSON.parse(readFileSync(path, 'utf8')) ?? {}).size ?? {};
  const fail = (field: string, want: string): never => {
    throw new Error(`${REPO_SETTINGS_PATH}: size.${field} must be ${want}.`);
  };
  const sizes = file.sizes ?? DEFAULT_SIZE.sizes;
  const starts = typeof sizes === 'object' && sizes !== null && !Array.isArray(sizes) ? Object.values(sizes) : [];
  const ascending = starts.length > 0 && starts[0] === 0
    && starts.every((n, i) => Number.isInteger(n) && (i === 0 || (n as number) > (starts[i - 1] as number)));
  if (!ascending) fail('sizes', 'names with the changed lines each starts at, the first at 0, each bigger than the last');
  const size = (field: 'reviewFrom' | 'failFrom'): string | null => {
    const value = field in file ? file[field] : DEFAULT_SIZE[field];
    if (value !== null && !(typeof value === 'string' && value in sizes)) fail(field, `one of ${Object.keys(sizes).join(', ')}, or null`);
    return value;
  };
  const ignored = file.ignored ?? DEFAULT_SIZE.ignored;
  if (!Array.isArray(ignored) || !ignored.every((g) => typeof g === 'string' && g.trim() !== '')) fail('ignored', 'a list of paths');
  return { sizes, reviewFrom: size('reviewFrom'), failFrom: size('failFrom'), ignored };
}
