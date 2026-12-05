import { report } from '../../checks/lib/action.ts';
import type { OpenIssues } from '../../checks/lib/issue.ts';
import { loadSettings } from '../../checks/lib/settings.ts';
import { runAudit } from './audit.ts';

// The tracker's credentials live in lookout's settings, held by lookout's app, never in
// the repo or its secrets. Until the app connects a tracker, none is connected here.
const tracker: OpenIssues | undefined = undefined;

const result = await runAudit(loadSettings(), tracker);
if (result.skipped) {
  console.log(`::notice::${result.skipped}`);
} else {
  for (const line of result.log) console.log(line);
  report(result.problems);
}
