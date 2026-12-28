# AGENTS.md

mini-agent is a tiny terminal chat bot that runs on `deepseek-v4.1-flash` through
OpenCode Go's OpenAI-compatible inference API, with one dependency, the `openai`
package, beyond Node 22.18+. `src/agent.ts` builds a system prompt from `SOUL.md`,
`USER.md` and `MEMORY.md`, then loops over user messages. It has no tools.

## Commit rule

Write conventional commits in plain English that describe what was done to the code, not what you did. Describe the change itself, not the process — "refactor: tighten agent.ts types and clarify structure", never "I decided to refactor" or "Made some changes".
