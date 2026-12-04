import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { installGitleaks, scanPullRequest, type Finding } from './scan.ts';

let gitleaks: string;
before(async () => {
  gitleaks = await installGitleaks(join(tmpdir(), 'lookout-gitleaks-cache'));
});

// A fake Stripe test key, made fresh each run. It is built from parts so this
// file holds no key itself, and lookout's own secret scan stays green.
function fakeTestKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const body = Array.from({ length: 24 }, () => chars[randomInt(chars.length)]).join('');
  return ['sk', 'test', body].join('_');
}

const KEY_FILE = 'config/app.env';

// A repo with a base commit holding `baseFiles`, and a pull request on top
// that plants a fake key. Returns the repo and its base and head commits.
function repoWithPlantedKey(baseFiles: Record<string, string> = {}) {
  const repo = mkdtempSync(join(tmpdir(), 'lookout-scan-'));
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  const write = (files: Record<string, string>) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, path)), { recursive: true });
      writeFileSync(join(repo, path), text);
    }
  };
  const commit = (files: Record<string, string>, message: string) => {
    write(files);
    git('add', '--all');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '--quiet', '--allow-empty', '-m', message);
    return git('rev-parse', 'HEAD');
  };
  git('init', '--quiet', '--initial-branch=main');
  const base = commit({ 'README.md': 'a repo\n', ...baseFiles }, 'base');
  const key = fakeTestKey();
  const planted = commit({ [KEY_FILE]: `PAYMENTS_KEY=${key}\n` }, 'plant a fake key');
  return { repo, base, planted, key, commit };
}

function only(findings: Finding[]): Finding {
  assert.equal(findings.length, 1, `one finding, got ${JSON.stringify(findings)}`);
  return findings[0];
}

test('a planted test key fails the scan', async () => {
  const { repo, base, planted, key } = repoWithPlantedKey();
  const result = await scanPullRequest({ gitleaks, repo, base, head: planted });
  const finding = only(result.findings);
  assert.equal(finding.file, KEY_FILE);
  assert.equal(finding.line, 1);
  assert.equal(finding.commit, planted);
  assert.equal(finding.rule, 'stripe-access-token');
  assert.ok(!JSON.stringify(result).includes(key), 'the key is not repeated in the result');
});

test('exceptions added in the same pull request do not let the key pass', async () => {
  const { repo, base, planted, key, commit } = repoWithPlantedKey();
  const first = only((await scanPullRequest({ gitleaks, repo, base, head: planted })).findings);
  const head = commit({
    // Each kind of exception gitleaks reads: an ignore file with the finding's
    // fingerprints, a config that allows the file, and an inline allow comment.
    '.gitleaksignore': `${first.fingerprint}\n${KEY_FILE}:${first.rule}:${first.line}\n`,
    '.gitleaks.toml': `[extend]\nuseDefault = true\n\n[[allowlists]]\npaths = ['''^config/''']\n`,
    [KEY_FILE]: `PAYMENTS_KEY=${key} # gitleaks:allow\n`,
  }, 'excuse the key');
  const result = await scanPullRequest({ gitleaks, repo, base, head });
  assert.ok(result.findings.some((f) => f.fingerprint === first.fingerprint), 'the planted key still fails');
});

test('an exception on the base branch does let the key pass', async (t) => {
  await t.test('an ignore entry', async () => {
    const ignore = `${KEY_FILE}:stripe-access-token:1\n`;
    const { repo, base, planted } = repoWithPlantedKey({ '.gitleaksignore': ignore });
    assert.deepEqual((await scanPullRequest({ gitleaks, repo, base, head: planted })).findings, []);
  });
  await t.test('a config allowlist', async () => {
    const config = `[extend]\nuseDefault = true\n\n[[allowlists]]\npaths = ['''^config/''']\n`;
    const { repo, base, planted } = repoWithPlantedKey({ '.gitleaks.toml': config });
    assert.deepEqual((await scanPullRequest({ gitleaks, repo, base, head: planted })).findings, []);
  });
});
