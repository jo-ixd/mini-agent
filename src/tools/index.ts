import { createBash } from './bash.ts';
import { skillList, skillLoad } from './skill_load.ts';
import { webFetch } from './web_fetch.ts';
import { webSearch } from './web_search.ts';

export { skillList };

export function tool(name: string, description: string, input: string, run: (value: string) => string | Promise<string>) {
  return {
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
  };
}

export function createTools(approve: (command: string) => Promise<boolean>) {
  return [webSearch, webFetch, skillLoad, createBash(approve)];
}

export const toolList = createTools(async () => false).map(({ function: { name, description } }) => `- ${name}: ${description}`).join('\n');
