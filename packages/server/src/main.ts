// Serves the saved records on http://127.0.0.1:8787 (PORT to change it).
import { createApp } from './app.ts';
import { toView } from './fields.ts';
import { readRecordFiles } from './records.ts';

const port = Number(process.env.PORT ?? 8787);
const prs = readRecordFiles(new URL('../records/', import.meta.url)).map(({ file, record }) => toView(file, record));

createApp(prs).listen(port, '127.0.0.1', () => {
  console.log(`lookout server: ${prs.length} saved pull requests on http://127.0.0.1:${port}`);
});
