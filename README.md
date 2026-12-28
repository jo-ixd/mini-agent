# mini-agent

A tiny terminal chat bot using `deepseek-v4.1-flash` via OpenCode Go's OpenAI-compatible
inference endpoint. Requires Node **22.18+** (Node 24 recommended).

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

- `SOUL.md`: how the bot should act.
- `USER.md`: your preferences.
- `MEMORY.md`: anything worth remembering. Edit it by hand; the bot cannot write to it.

The bot has no tools or live data, so exchange rates come from the model and may be out of date.

Chats and these files are sent to OpenCode's inference API and its model provider.
Requests can incur charges. Never commit API keys.

For local mock testing, set `OPENCODE_BASE_URL` to override the API base URL.
