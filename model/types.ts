/** A glossary term, named after SKOS (https://www.w3.org/TR/skos-reference/). */
export interface Concept {
  /** The one word to use. */
  prefLabel: string;
  /** Words ruled out for the same meaning. */
  altLabel: readonly string[];
  definition: string;
}

/** What holds a rule: a check, by its id, or judgment, with why no machine can decide it. */
export type Holder = { check: string } | { judgment: string };

export const SECTIONS = ['Work', 'Tests', 'Secrets', 'Pull requests', 'Ground and write'] as const;
export type Section = (typeof SECTIONS)[number];

export interface Rule {
  id: string;
  section: Section;
  /** The rule as AGENTS.md says it, in Markdown. */
  text: string;
  holder: Holder;
}

/** What a check reads, or why it skips. */
export type Read<I> = { input: I } | { skip: string };

export interface Example<I> {
  input: I;
  /** Why this input gives this answer. */
  note: string;
}

export interface Check<I> {
  id: string;
  /** The inputs it reads, as paths into the event payload. */
  reads: readonly string[];
  failsWhen: string;
  skipsWhen: string;
  /** Reads the input from the GitHub event payload, and nothing live. */
  read(event: unknown): Read<I>;
  /** The problems with the input; none means it passes. */
  judge(input: I): string[];
  /** The examples run as the check's tests. */
  examples: { passing: readonly Example<I>[]; failing: readonly [Example<I>, ...Example<I>[]] };
}

// Checks of different inputs share one list; each is typed where it is defined.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyCheck = Check<any>;

export interface Model {
  glossary: readonly Concept[];
  rules: readonly Rule[];
  checks: readonly AnyCheck[];
}

