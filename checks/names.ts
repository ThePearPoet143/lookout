// The one list of check names. Each name is a folder under checks/, a job in
// .github/workflows/core.yml, and the name rule sets require.
export const CHECK_NAMES = ['pr-title', 'pr-body', 'secret-scan', 'branch', 'test-changes'] as const;

export type CheckName = (typeof CHECK_NAMES)[number];
