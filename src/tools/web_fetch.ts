import { exa } from './exa.ts';
import { tool } from './index.ts';

export const webFetch = tool('web_fetch', 'Read a web page as text. Use when the user shares a link or a search result needs more detail.', 'url', (url) =>
  exa('web_fetch_exa', { urls: [url], maxCharacters: 15_000 }));
