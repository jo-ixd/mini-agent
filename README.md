# mini-agent

A tiny terminal chat bot using `deepseek-v4.1-flash` via OpenCode Go's OpenAI-compatible
inference endpoint. Requires Node **22.18+** (Node 24 recommended)
and [Glow](https://github.com/charmbracelet/glow), which formats the replies.

## Run

```bash
npm install
cp .env.example .env
# Fill in key and run
npm start
```

A missing `.env` is fine if you've exported `OPENCODE_API_KEY`. Type `/exit` to quit.
Chat history lasts for that session only.

## Personality

Three files are read at startup and joined into the system prompt:

- `src/SOUL.md`: how the bot should act.
- `src/USER.md`: your preferences.
- `src/MEMORY.md`: anything worth remembering. Edit it by hand; the bot cannot write to it.

## Tools

- `web_search`: search the web.
- `web_fetch`: read a web page.
- `skill_load`: load a skill's instructions.
- `bash`: run a bash command, with a 60 second limit.

**Bash runs without asking you first.** There is no sandbox, so the bot can do anything your user can.
Each command is printed as it runs, and its output is sent to the model provider.

The web tools use Exa's public endpoint (`https://mcp.exa.ai/mcp`), which works without a key but has a
low free limit. If searches start failing, get a key from Exa and set `EXA_API_KEY` in `.env`.
Searches and page addresses are sent to Exa.

## Skills

Each skill is a `skills/<name>/SKILL.md` file with a `description` line that tells the bot when to use it.
Ask it to reply as Rick to try the `rick` skill.

Chats and these files are sent to OpenCode's inference API and its model provider.
Requests can incur charges. Never commit API keys.

For local mock testing, set `OPENCODE_BASE_URL` to override the API base URL.
