# ambi-mcp

A small [MCP](https://modelcontextprotocol.io) server that gives AI coding tools one shared project context.

Every new AI session starts with no memory of the last one. I kept pasting the same background into each tool, so I moved it into one markdown file that any MCP client can read and update. Switch tools, and the next one picks up where the last one stopped.

## Tools

| Tool | What it does |
| --- | --- |
| `read_context` | Returns the whole context file. Called at the start of a session. |
| `write_context` | Overwrites the whole file. |
| `patch_context` | Updates one section by its heading, or adds it if it's missing. The rest of the file stays as it was. |

## Design choices

- **Plain markdown, not a database.** I can open the file, read what my tools think is true, and correct it by hand.
- **Patch, not only overwrite.** Rewriting the whole file for one decision costs tokens and risks losing something, so a tool can send just the section that changed.
- **Local only.** The server runs over stdio and makes no network calls. The context file is in `.gitignore`.

## Setup

Requires Node.js 20 or later.

```bash
git clone https://github.com/Sunny-ybe/ambi-mcp.git
cd ambi-mcp
npm install
npm test
```

Add it to your MCP client. For Claude Desktop, in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "ambi": {
      "command": "node",
      "args": ["/absolute/path/to/ambi-mcp/ambi-mcp.js"],
      "env": { "AMBI_BRAIN_PATH": "/absolute/path/to/brain.md" }
    }
  }
}
```

Use the same `AMBI_BRAIN_PATH` in each client and they all share one context. Without it, the server uses `brain.md` in this folder.

## Limits

- It returns the whole file, so it suits a project brief, not thousands of notes. For search over a large history, see [Ambi](https://github.com/Sunny-ybe/Ambi-local).
- If two tools write at the same moment, the last write wins.
