// Reads the saved records: one JSON file per pull request, in the shape of
// @lookout/shared-types. A record may leave fields out; fields.ts says which.
import { readdirSync, readFileSync } from 'node:fs';
import type { PullRequest } from '@lookout/shared-types';

export type RecordFile = { file: string; record: unknown };

export function readRecordFiles(dir: URL): RecordFile[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({ file, record: JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as unknown }));
}

export function readRecords(dir: URL): PullRequest[] {
  return readRecordFiles(dir).map(({ record }) => record as PullRequest);
}
