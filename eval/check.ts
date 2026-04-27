/**
 * Last-resort grader: did the agent change ANY non-eval source file
 * relative to the main branch? Generated when the fixture has neither
 * a test script nor a typecheck script. Better than 0/0 silent
 * failures — at least signals whether the agent did anything.
 *
 * Usage:  npx tsx eval/check.ts
 */
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileP = promisify(execFile);

async function main(): Promise<void> {
  const cwd = process.cwd();
  let changed = 0;
  try {
    const r = await execFileP('git', ['diff', '--name-only', 'origin/main', 'HEAD'], { cwd });
    changed = r.stdout
      .split('\n')
      .filter((l) => l && !l.startsWith('eval/'))
      .length;
  } catch {
    /* repo state unknown — treat as 0 changes */
  }
  const passed = changed > 0;
  process.stdout.write(JSON.stringify({
    taskName: process.env.EVAL_TASK_NAME ?? 'unknown',
    checks: [{ name: 'agent modified files', passed, detail: `${changed} file(s) changed vs main` }],
    tscExit: null,
    tscErrors: -1,
    score: passed ? 1 : 0,
    scoreMax: 1,
  }, null, 2) + '\n');
  process.exit(passed ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
