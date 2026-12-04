// Reads the saved records: one JSON file per pull request, in the shape of
// @lookout/shared-types.
import { readdirSync, readFileSync } from 'node:fs';
import type { PullRequest } from '@lookout/shared-types';

export function readRecords(dir: URL): PullRequest[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as PullRequest);
}
