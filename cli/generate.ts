// pnpm generate: write the generated files from the model.
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, render } from '../generate/index.ts';
import { loadSettings } from '../lib/settings.ts';
import { buildModel } from '../model/index.ts';

const settings = loadSettings();
for (const [path, content] of Object.entries(render(buildModel(settings), settings))) {
  const url = new URL(path, ROOT);
  mkdirSync(new URL('./', url), { recursive: true });
  writeFileSync(url, content);
  console.log(`wrote ${path}`);
}
