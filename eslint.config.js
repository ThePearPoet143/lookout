// One rule for now: the screens never import the server, so nothing the server
// holds (tokens, later) can end up in the browser bundle.
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const SERVER_IN_SCREENS = 'The screens run in the browser; get server data through its API instead.';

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
    },
  },
]);
