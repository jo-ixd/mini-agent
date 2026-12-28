import { execFile } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { promisify } from 'node:util';

const skillsDir = new URL('../skills/', import.meta.url);
const skills = new Map(readdirSync(skillsDir).map((name) => [name, readFileSync(new URL(`${name}/SKILL.md`, skillsDir), 'utf8')]));

export const skillList = [...skills].map(([name, text]) => `- ${name}: ${text.match(/^description: (.*)$/m)?.[1]}`).join('\n');

const exaKey = process.env.EXA_API_KEY;

async function exa(name: string, args: object) {
  const response = await fetch('https://mcp.exa.ai/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...(exaKey && { 'x-api-key': exaKey }),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Exa returned HTTP ${response.status}`);
  const body = await response.text();
  const { result, error } = JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body);
  if (error) throw new Error(error.message);
  return result.content.map((part: { text?: string }) => part.text ?? '').join('\n').slice(0, 20_000);
}

async function bash(command: string) {
  const running = promisify(execFile)('bash', ['-lc', command], { timeout: 60_000 });
  running.child.stdin?.end();
  const { stdout, stderr, failure } = await running.then(
    (output) => ({ ...output, failure: '' }),
    (error) => ({ stdout: error.stdout, stderr: error.stderr, failure: typeof error.code === 'number' ? `Exit code ${error.code}` : 'Stopped: timed out or too much output' }),
  );
  return [failure, stdout, stderr].filter(Boolean).join('\n').slice(0, 20_000) || 'Done, no output';
}

const tool = (name: string, description: string, input: string, run: (value: string) => string | Promise<string>) => ({
  type: 'function' as const,
  function: {
    name,
    description,
    parameters: { type: 'object' as const, properties: { [input]: { type: 'string' as const } }, required: [input], additionalProperties: false },
    function: async (args: string) => {
      console.log(`→ ${name} ${args}`);
      try {
        return await run(JSON.parse(args)[input]);
      } catch (error) {
        return `Error: ${error instanceof Error ? error.message : error}`;
      }
    },
  },
});

export const tools = [
  tool('web_search', 'Search the web. Use for anything current, such as news, prices or exchange rates.', 'query', (query) =>
    exa('web_search_exa', { query, objective: query, numResults: 5 })),
  tool('web_fetch', 'Read a web page as text. Use when the user shares a link or a search result needs more detail.', 'url', (url) => exa('web_fetch_exa', { urls: [url], maxCharacters: 15_000 })),
  tool('skill_load', 'Load the full instructions for a skill by name. Use first when a request matches a skill in the skills list, then follow it.', 'name', (name) => skills.get(name) ?? `Error: no skill called ${name}`),
  tool('bash', 'Run a bash command on the user\'s computer, with a 60 second limit. Use only for what the user asked for, and ask before deleting or overwriting anything.', 'command', bash),
];

export const toolList = tools.map(({ function: { name, description } }) => `- ${name}: ${description}`).join('\n');
