import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tool } from './tool.ts';

const denyList = [
  { pattern: /(?<![\w.])\.env(?!\.example\b)(?![\w-])/, reason: 'accessing .env files is blocked' },
];

async function runBash(command: string) {
  const running = promisify(execFile)('bash', ['-lc', command], { timeout: 60_000 });
  running.child.stdin?.end();
  const { stdout, stderr, failure } = await running.then(
    (output) => ({ ...output, failure: '' }),
    (error) => ({ stdout: error.stdout, stderr: error.stderr, failure: typeof error.code === 'number' ? `Exit code ${error.code}` : 'Stopped: timed out or too much output' }),
  );
  return [failure, stdout, stderr].filter(Boolean).join('\n').slice(0, 20_000) || 'Done, no output';
}

export function createBash(approve: (command: string) => Promise<boolean>) {
  return tool('bash', 'Run a bash command on the user\'s computer, with a 60 second limit. The user approves each command before it runs. Use for shell and local file commands; if a job feeds fetch/search results into file edits or needs 3+ tool calls in code, use execute_code instead. Use only for what the user asked for.', 'command', async (command) => {
    const blocked = denyList.find((rule) => rule.pattern.test(command));
    if (blocked) return `Blocked by policy: ${blocked.reason}. Tell the user instead of trying to work around it.`;
    if (!(await approve(command))) return 'Cancelled: the user did not approve this command.';
    return runBash(command);
  });
}
