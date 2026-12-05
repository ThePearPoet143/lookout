// The screens never import the server, statically or by import(), so nothing the server
// holds (tokens, later) can end up in the browser bundle.
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const SERVER_IN_SCREENS = 'The screens run in the browser; get server data through its API instead.';

// The server by package name, or by a relative path: ../../server/… or …/packages/server/…
const SERVER_PACKAGE = '^@lookout\\/server(\\/|$)';
const SERVER_RELATIVE = '^(\\.\\.?\\/)+(.*\\/)?(packages\\/)?server(\\/|$)';

// no-restricted-imports sees static imports only, so import() of the server is
// matched here: by a string source, or a template literal's first part.
const dynamicServerImports = [SERVER_PACKAGE, SERVER_RELATIVE].flatMap((re) => [
  { selector: `ImportExpression[source.value=/${re}/]`, message: SERVER_IN_SCREENS },
  { selector: `ImportExpression[source.quasis.0.value.cooked=/${re}/]`, message: SERVER_IN_SCREENS },
]);

export default defineConfig([
  { ignores: ['**/dist/'] },
  { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
  {
    files: ['packages/screens/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@lookout/server', '@lookout/server/*'], message: SERVER_IN_SCREENS },
            // A relative path into the server package: ../../server/… or …/packages/server/…
            { regex: '^(\\.\\.?/)+(.*/)?(packages/)?server(/|$)', message: SERVER_IN_SCREENS },
          ],
        },
      ],
      'no-restricted-syntax': ['error', ...dynamicServerImports],
    },
  },
]);
