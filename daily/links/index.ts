import { fileURLToPath } from 'node:url';
import { report } from '../../checks/lib/action.ts';
import { checkLinks, fetchLink } from './links.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { read, problems } = await checkLinks(root, fetchLink);
console.log(`Links: ${read} read, ${problems.length} broken.`);
report(problems);
