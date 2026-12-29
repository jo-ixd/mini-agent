# AGENTS.md

mini-agent is a tiny terminal chat bot using `deepseek-v4.1-flash` via OpenCode Go.
Dependencies: Node 22.18+, the `openai` package, `glow`, and `python3` (for the `execute_code` tool). Run with `npm start`.

- `src/agent.ts`: builds the system prompt from `src/{SOUL,USER,MEMORY}.md` and runs the chat loop.
- `src/tools/`: one tool per file, combined in `src/tools/index.ts`.
- `src/skills/<name>/SKILL.md`: skills loaded by `skill_load`.

## Commit rule

Conventional commits in plain English describing the code change, not the process:
"refactor: tighten agent.ts types", never "Made some changes".
