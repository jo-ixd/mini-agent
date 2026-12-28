import { exa } from './exa.ts';
import { tool } from './index.ts';

export const webSearch = tool('web_search', 'Search the web. Use for anything current, such as news, prices or exchange rates.', 'query', (query) =>
  exa('web_search_exa', { query, objective: query, numResults: 5 }));
