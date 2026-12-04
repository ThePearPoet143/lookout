// The checks report: one comment on the pull request listing every check in
// names.ts, its result and, for a failure, its first line. Updated in place.

// The needs context: each check job's result and outputs.
export type Needs = Record<string, { result: string; outputs: Record<string, string> }>;

// A comment on the pull request; bot is true when this workflow's token wrote it.
export type Comment = { id: number; body: string; bot: boolean };

// What the report needs from GitHub, for one pull request.
export interface CommentsApi {
  headSha(): Promise<string>;
  listComments(): Promise<Comment[]>;
  createComment(body: string): Promise<void>;
  updateComment(id: number, body: string): Promise<void>;
}

export const MARKER = '<!-- lookout:checks-report -->';

const RESULTS: Record<string, string> = {
  success: 'passed',
  failure: 'failed',
  cancelled: 'cancelled',
  skipped: 'skipped',
};

function cell(text: string): string {
  return text.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
}

export function renderReport(names: readonly string[], needs: Needs, sha: string): string {
  const rows = names.map((name) => {
    const job = needs[name];
    const result = job ? (RESULTS[job.result] ?? job.result) : 'not run';
    const line = job?.result === 'failure' ? (job.outputs?.['first-line'] || 'See the job log.') : '';
    return `| ${name} | ${result} | ${cell(line)} |`;
  });
  return [
    MARKER,
    '### lookout checks',
    '',
    '| Check | Result | First line |',
    '| --- | --- | --- |',
    ...rows,
    '',
    `For commit ${sha}.`,
  ].join('\n');
}

// Adds the report, or updates the one already there. A run for a commit that is
// no longer the pull request's head leaves the report alone.
export async function publishReport(api: CommentsApi, sha: string, body: string): Promise<'created' | 'updated' | 'skipped'> {
  if ((await api.headSha()) !== sha) return 'skipped';
  const existing = (await api.listComments()).find((c) => c.bot && c.body.startsWith(MARKER));
  if (existing) {
    await api.updateComment(existing.id, body);
    return 'updated';
  }
  await api.createComment(body);
  return 'created';
}
