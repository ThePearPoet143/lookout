// Hides secrets in text from a session file, before it leaves the reader.
// It errs toward hiding: a hidden word that wasn't a secret costs little.

const HIDDEN = '[hidden]';

const TOKENS: RegExp[] = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g, // GitHub tokens
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g, // GitHub fine-grained tokens
  /\bsk-ant-[A-Za-z0-9_-]{16,}/g, // Anthropic keys
  /\blin_(?:api|oauth)_[A-Za-z0-9]{16,}/g, // Linear keys
  /\bsk-[A-Za-z0-9_-]{20,}/g, // other sk- keys
  /\bAKIA[0-9A-Z]{16}\b/g, // AWS access keys
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, // JWTs
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
];

// "Authorization: Bearer x", "authorization=token x": keep the label, hide the rest of the value.
const AUTH_HEADER = /(\b(?:proxy-)?authorization\b["']?\s*[:=]\s*["']?)(?:(?:bearer|token|basic)\s+)?[^\s"',;\\]+/gi;

// NAME_TOKEN=value, "apiKey": "value", password: value.
const NAMED_VALUE =
  /(\b[A-Za-z0-9_.-]*(?:token|secret|password|passwd|api[_-]?key|private[_-]?key|access[_-]?key|credential)s?\b["']?\s*[:=]\s*["']?)([^\s"',;&\\]{6,})/gi;

export function hideSecrets(text: string): string {
  let out = text;
  for (const pattern of TOKENS) out = out.replace(pattern, HIDDEN);
  out = out.replace(AUTH_HEADER, `$1${HIDDEN}`);
  out = out.replace(NAMED_VALUE, (match, label: string, value: string) =>
    value === HIDDEN ? match : `${label}${HIDDEN}`,
  );
  return out;
}
