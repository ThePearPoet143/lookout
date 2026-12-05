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
