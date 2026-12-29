import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tool } from './tool.ts';

type RunnableTool = {
  function: {
    name: string;
    description?: string;
    parameters: { properties: Record<string, unknown> };
    function: (args: string) => string | Promise<string>;
  };
};

const TIMEOUT_MS = 60_000;
const MAX_TOOL_CALLS = 50;
const MAX_STDOUT_CHARS = 20_000;
const MAX_STDERR_CHARS = 8_000;
const MAX_REQUEST_CHARS = 1_000_000;

function buildStub(entries: { name: string; input: string; description: string }[], socketPath: string) {
  const lines = [
    'import json',
    'import socket',
    '',
    `SOCKET_PATH = ${JSON.stringify(socketPath)}`,
    `__all__ = ${JSON.stringify(entries.map((e) => e.name))}`,
    '',
    '',
    'def _call(tool, arg):',
    '    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:',
    `        s.settimeout(${TIMEOUT_MS / 1000 + 10})`,
    '        s.connect(SOCKET_PATH)',
    '        s.sendall((json.dumps({"tool": tool, "arg": arg}) + "\\n").encode("utf-8"))',
    '        with s.makefile("r", encoding="utf-8") as f:',
    '            line = f.readline()',
    '    if not line:',
    '        raise RuntimeError("Tool server closed the connection without a result")',
    '    data = json.loads(line)',
    '    if "error" in data:',
    '        raise RuntimeError(data["error"])',
    '    return data["result"]',
  ];
  for (const entry of entries) {
    lines.push('', '', `def ${entry.name}(${entry.input}: str) -> str:`, `    ${JSON.stringify(entry.description)}`, `    return _call(${JSON.stringify(entry.name)}, ${entry.input})`);
  }
  return `${lines.join('\n')}\n`;
}

function runPython(dir: string, scriptPath: string, onSettled: () => void) {
  return new Promise<{ code: number | null; signal: string | null; timedOut: boolean; stdout: string; stderr: string }>((resolve) => {
    const child = spawn('python3', [scriptPath], {
      cwd: process.cwd(),
      env: { PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin', HOME: process.env.HOME ?? dir, LANG: 'C.UTF-8', PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' },
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let done = false;
    let drainTimer: ReturnType<typeof setTimeout> | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: { code: number | null; signal: string | null; timedOut: boolean }) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(drainTimer);
      clearTimeout(fallbackTimer);
      child.stdout.destroy();
      child.stderr.destroy();
      onSettled();
      resolve({ ...result, stdout, stderr });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid) {
        try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      }
      fallbackTimer = setTimeout(() => finish({ code: null, signal: 'SIGKILL', timedOut: true }), 1000);
    }, TIMEOUT_MS);
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      if (stdout.length < MAX_STDOUT_CHARS * 2) stdout = (stdout + chunk).slice(0, MAX_STDOUT_CHARS * 2);
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr = (stderr + chunk).slice(-MAX_STDERR_CHARS);
    });
    child.on('error', (error) => {
      stderr = `${stderr}\nFailed to start python3: ${error.message}`.trim();
    });
    child.on('exit', (code, signal) => {
      drainTimer = setTimeout(() => finish({ code, signal, timedOut }), 200);
    });
    child.on('close', (code, signal) => finish({ code, signal, timedOut }));
  });
}

export function createExecuteCode(rpcTools: RunnableTool[]) {
  const entries = rpcTools.map((t) => ({
    name: t.function.name,
    input: Object.keys(t.function.parameters.properties)[0],
    description: (t.function.description ?? '').split('\n')[0].slice(0, 200),
  }));
  const runners = new Map(rpcTools.map((t, i) => [entries[i].name, { input: entries[i].input, run: t.function.function }]));
  const description = [
    'Run a Python 3 script on this computer to batch multi-step work into one tool call. Besides calling the functions below, the script itself can read, create, edit and rewrite files (open/pathlib), run calculations and measure its own runtime with time.perf_counter, and loop or run calls in parallel. Only the script\'s stdout (print output) is returned to you, plus stderr if non-empty, with a 60s timeout; intermediate tool results stay out of your context.',
    'Available via `from mini_tools import ...` (all arguments and return values are strings, not JSON objects):',
    ...entries.map((e) => `- ${e.name}(${e.input}: str) -> str: ${e.description}`),
    `bash and execute_code itself are NOT available as mini_tools functions. Max ${MAX_TOOL_CALLS} tool calls per script.`,
    'Prefer this over chaining bash or web tool calls for multi-step jobs (several steps in one go): multi-lookup research, file read/rewrite combined with fetches, or benchmarking two approaches and comparing times. Scripts start in the current working directory. Use web_search or bash directly for a single lookup or one simple shell command. Never use Python to rerun commands the user declined or work around bash blocks.',
  ].join('\n');

  return tool('execute_code', description, 'code', async (code: string) => {
    const dir = await mkdtemp(join(tmpdir(), 'mini-agent-code-'));
    const socketPath = join(dir, 'rpc.sock');
    const scriptPath = join(dir, 'script.py');
    const sockets = new Set<Socket>();
    let calls = 0;

    const server = createServer((socket) => {
      sockets.add(socket);
      socket.on('error', () => {});
      socket.on('close', () => sockets.delete(socket));
      let buffer = '';
      let handled = false;
      socket.setEncoding('utf8');
      socket.on('data', (chunk: string) => {
        if (handled) return;
        buffer += chunk;
        const newline = buffer.indexOf('\n');
        if (newline === -1) {
          if (buffer.length > MAX_REQUEST_CHARS) {
            handled = true;
            socket.destroy();
          }
          return;
        }
        handled = true;
        if (newline > MAX_REQUEST_CHARS) {
          socket.destroy();
          return;
        }
        void (async () => {
          let reply: { result?: string; error?: string };
          try {
            const { tool: name, arg } = JSON.parse(buffer.slice(0, newline));
            if (typeof name !== 'string' || typeof arg !== 'string') throw new Error('Expected JSON {"tool": name, "arg": string}');
            const target = runners.get(name);
            if (!target) throw new Error(`Tool "${name}" is not available in execute_code. Available: ${[...runners.keys()].join(', ')}`);
            if (calls >= MAX_TOOL_CALLS) throw new Error(`Reached the limit of ${MAX_TOOL_CALLS} tool calls per script`);
            calls++;
            reply = { result: await target.run(JSON.stringify({ [target.input]: arg })) };
          } catch (error) {
            reply = { error: error instanceof Error ? error.message : String(error) };
          }
          try { socket.end(JSON.stringify(reply) + '\n'); } catch {}
        })().catch(() => {});
      });
    });

    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(socketPath, () => {
          server.off('error', reject);
          server.on('error', () => {});
          resolve();
        });
      });
      await writeFile(join(dir, 'mini_tools.py'), buildStub(entries, socketPath));
      await writeFile(scriptPath, code);

      const started = Date.now();
      const result = await runPython(dir, scriptPath, () => {
        for (const s of sockets) s.destroy();
      });
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      const out = result.stdout.trim();
      const err = result.stderr.trim();
      const parts = [result.timedOut ? `Timed out after ${TIMEOUT_MS / 1000}s and killed.` : `Exit code ${result.code}${result.signal ? ` (${result.signal})` : ''} (${calls} tool calls, ${seconds}s)`];
      parts.push(out ? out.slice(0, MAX_STDOUT_CHARS) + (out.length > MAX_STDOUT_CHARS ? '\n...[stdout truncated]' : '') : '(no stdout)');
      if (err) parts.push(`stderr:\n${err}`);
      return parts.join('\n\n');
    } finally {
      for (const s of sockets) s.destroy();
      server.close();
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });
}
