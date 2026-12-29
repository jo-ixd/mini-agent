# mini-agent

A tiny terminal chat bot using `deepseek-v4.1-flash` via OpenCode Go.
Requires Node **22.18+**, [Glow](https://github.com/charmbracelet/glow) and **python3** (for the `execute_code` tool).

Alongside `web_search`, `web_fetch`, `skill_load` and `bash`, the bot has an `execute_code` tool: it writes a short Python script that can read/write files, time work and call `web_search`, `web_fetch` and `skill_load` from `mini_tools` over a local Unix socket, and only the script's `print()` output is returned to the model. This batches multi-step jobs into one call and keeps intermediate results out of context. The script runs locally without sandboxing.

## Run

```bash
npm install
cp .env.example .env   # add your OPENCODE_API_KEY
npm start              # /exit to quit
```

## Installing Glow

Replies are formatted with Glow. Install it with your package manager
(`sudo snap install glow` on Ubuntu, or `brew install glow` on macOS), or follow
the [Glow installation guide](https://github.com/charmbracelet/glow#installation).
