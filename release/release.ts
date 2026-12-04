// A release: tags a commit vX.Y.Z and writes notes GitHub generates from the
// pull requests since the last release. A dry run shows the tag and notes and
// creates nothing.
import type { Api } from '../checks/lib/github.ts';

export type { Api };

export type Planned = { tag: string; target: string; name: string; notes: string };

export async function release(options: {
  repo: string;
  tag: string;
  target: string;
  dryRun: boolean;
  api: Api;
  log: (line: string) => void;
}): Promise<Planned> {
  const { repo, tag, target, dryRun, api, log } = options;
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error(`The tag "${tag}" must read vX.Y.Z, like v1.2.3.`);

  const ref = await api('GET', `/repos/${repo}/git/ref/tags/${tag}`);
  if (ref.status === 200) throw new Error(`The tag ${tag} already exists in ${repo}.`);
  if (ref.status !== 404) throw new Error(`Could not check the tag ${tag}: ${ref.status}.`);

  // GitHub writes the notes; this call saves nothing.
  const generated = await api('POST', `/repos/${repo}/releases/generate-notes`, { tag_name: tag, target_commitish: target });
  if (generated.status !== 200) throw new Error(`Could not generate the notes: ${generated.status}: ${JSON.stringify(generated.data)}`);
  const planned: Planned = { tag, target, name: generated.data.name, notes: generated.data.body };

  log(dryRun ? 'Dry run: no tag or release is created.' : `Releasing ${repo}.`);
  log(`${dryRun ? 'Would tag' : 'Tagging'} ${tag} at ${target}, release "${planned.name}", with these notes:`);
  log('');
  log(planned.notes);

  if (!dryRun) {
    const created = await api('POST', `/repos/${repo}/releases`, {
      tag_name: tag,
      target_commitish: target,
      name: planned.name,
      body: planned.notes,
    });
    if (created.status !== 201) throw new Error(`Could not create the release: ${created.status}: ${JSON.stringify(created.data)}`);
    log('');
    log(`Released: ${created.data.html_url}`);
  }
  return planned;
}
