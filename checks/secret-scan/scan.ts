// Runs gitleaks over a pull request's commits. The exceptions it honours come
// from the base commit only, so a pull request can't excuse its own secret.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const VERSION = '8.30.1';

// SHA-256 of each release archive, from gitleaks_8.30.1_checksums.txt of the release.
const ARCHIVES: Record<string, { asset: string; sha256: string }> = {
  'linux-x64': { asset: 'linux_x64', sha256: '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb' },
  'linux-arm64': { asset: 'linux_arm64', sha256: 'e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080' },
  'darwin-x64': { asset: 'darwin_x64', sha256: 'dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709' },
  'darwin-arm64': { asset: 'darwin_arm64', sha256: 'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5' },
};

export type Finding = { file: string; line: number; commit: string; rule: string; fingerprint: string };

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

// Downloads the pinned gitleaks once into `cacheDir`, checks the archive's
// checksum every time, and unpacks the binary into a fresh folder.
export async function installGitleaks(cacheDir: string): Promise<string> {
  const archive = ARCHIVES[`${process.platform}-${process.arch}`];
  if (!archive) throw new Error(`No pinned gitleaks for ${process.platform}-${process.arch}.`);
  const name = `gitleaks_${VERSION}_${archive.asset}.tar.gz`;
  const cached = join(cacheDir, name);
  let data = existsSync(cached) ? readFileSync(cached) : undefined;
  if (!data || sha256(data) !== archive.sha256) {
    const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${name}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Downloading ${url} failed: ${response.status}.`);
    data = Buffer.from(await response.arrayBuffer());
    if (sha256(data) !== archive.sha256) throw new Error(`${name} does not match its pinned checksum.`);
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, data);
  }
  const dir = mkdtempSync(join(tmpdir(), 'gitleaks-'));
  const tarball = join(dir, name);
  writeFileSync(tarball, data);
  execFileSync('tar', ['-xzf', tarball, '-C', dir, 'gitleaks']);
  return join(dir, 'gitleaks');
}

// Scans the commits in `head` that are not in `base`. gitleaks reads
// .gitleaks.toml and .gitleaksignore from the folder it scans, so it scans a
// worktree of the base commit; gitleaks:allow comments are ignored.
export async function scanPullRequest(options: {
  gitleaks: string;
  repo: string;
  base: string;
  head: string;
}): Promise<{ findings: Finding[] }> {
  const { gitleaks, repo, base, head } = options;
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' });
  const work = mkdtempSync(join(tmpdir(), 'lookout-secret-scan-'));
  const baseTree = join(work, 'base');
  git('worktree', 'add', '--detach', '--quiet', baseTree, base);
  try {
    const report = join(work, 'report.json');
    const args = [
      'git', baseTree,
      `--log-opts=${base}..${head}`,
      '--gitleaks-ignore-path', baseTree,
      '--ignore-gitleaks-allow',
      '--redact',
      '--no-banner',
      '--report-format', 'json',
      '--report-path', report,
    ];
    const config = join(baseTree, '.gitleaks.toml');
    if (existsSync(config)) args.push('--config', config);
    // These would take precedence over the base's .gitleaks.toml.
    const env = { ...process.env };
    delete env.GITLEAKS_CONFIG;
    delete env.GITLEAKS_CONFIG_TOML;

    const run = spawnSync(gitleaks, args, { cwd: baseTree, env, encoding: 'utf8' });
    const raw = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : [];
    const findings: Finding[] = raw.map((f: Record<string, unknown>) => ({
      file: f.File, line: f.StartLine, commit: f.Commit, rule: f.RuleID, fingerprint: f.Fingerprint,
    }));
    // gitleaks exits 1 for leaks or an error; no findings with a non-zero exit is an error.
    if (run.status !== 0 && findings.length === 0) {
      throw new Error(`gitleaks failed (exit ${run.status}): ${run.stderr || run.error}`);
    }
    return { findings };
  } finally {
    git('worktree', 'remove', '--force', baseTree);
    rmSync(work, { recursive: true, force: true });
  }
}

// One problem per finding, naming where it is but never the secret.
export function describeFindings(findings: Finding[]): string[] {
  return findings.map((f) =>
    `${f.file}:${f.line} (commit ${f.commit.slice(0, 7)}) holds a secret, by gitleaks rule ${f.rule}. ` +
    'Remove it and revoke it. An exception counts only once it is on the base branch.');
}
