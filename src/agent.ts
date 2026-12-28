import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import OpenAI from 'openai';

const apiKey = process.env.OPENCODE_API_KEY;
if (!apiKey) throw new Error('Set OPENCODE_API_KEY first.');
const baseURL = process.env.OPENCODE_BASE_URL ?? 'https://opencode.ai/inference/go/openai/v1';
const client = new OpenAI({ apiKey, baseURL, defaultHeaders: { 'x-opencode-session': `mini-agent-${crypto.randomUUID()}` } });

const read = (name: string) => readFileSync(new URL(`../${name}.md`, import.meta.url), 'utf8');
const content = `Chat with the user. Stay in character and follow their preferences. You have no tools or live data, so say when a fact or exchange rate may be out of date.
Today is ${new Date().toDateString()}.\n\n# Soul\n${read('SOUL')}\n# User\n${read('USER')}\n# Memory\n${read('MEMORY')}`;
const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [{ role: 'system', content }];

const terminal = createInterface({ input: process.stdin, output: process.stdout, prompt: 'you> ' });
let open = true;
terminal.once('close', () => (open = false));
terminal.prompt();
for await (const line of terminal) {
  if (line.trim() === '/exit') break;
  if (line.trim()) {
    messages.push({ role: 'user', content: line });
    const { choices } = await client.chat.completions.create({ model: 'deepseek-v4.1-flash', reasoning_effort: 'medium', messages });
    messages.push(choices[0].message);
    console.log(`\n${choices[0].message.content}\n`);
  }
  if (open) terminal.prompt();
}
