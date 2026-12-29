import { createBash } from './bash.ts';
import { createExecuteCode } from './execute_code.ts';
import { skillList, skillLoad } from './skill_load.ts';
import { webFetch } from './web_fetch.ts';
import { webSearch } from './web_search.ts';

export { skillList };

export function createTools(approve: (command: string) => Promise<boolean>) {
  return [webSearch, webFetch, skillLoad, createBash(approve), createExecuteCode([webSearch, webFetch, skillLoad])];
}

export const toolList = createTools(async () => false).map(({ function: { name, description } }) => `- ${name}: ${description}`).join('\n');
