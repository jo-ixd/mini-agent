# mini-agent

A tiny terminal chat bot using `deepseek-v4.1-flash` via OpenCode Go.
Requires Node **22.18+** and [Glow](https://github.com/charmbracelet/glow).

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
