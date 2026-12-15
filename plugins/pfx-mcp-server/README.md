# Proffix Px5 (pfx-mcp) — local bridge plugin

Claude Code **stdio** plugin: runs [mcp-http-bridge.js](mcp-http-bridge.js) and `POST`s to an MCP HTTP endpoint.

**Prefer cloud?** Install `pfx-mcp-remote@pfx-mcp-server` instead (OAuth on mcp.pfx.ch, no local process).

## When to use this plugin

- Claude Code with local credentials
- **Self-hosted Go** on the same Mac/LAN (`POST /api/server` — classic JSON-RPC, not Streamable/OAuth)
- Custom MCP server URL

## Install

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-server@pfx-mcp-server
```

Node.js 18+ must be on `PATH`. This is a Claude Code marketplace plugin, not the official Claude Directory listing (that is `pfx-mcp-remote`).

## Configuration (`userConfig`)

| Field | Role |
| --- | --- |
| **API Key** (required) | Hosted key from https://mcp.pfx.ch, or the `apiKey` of your self-hosted instance (no `Bearer` prefix) |
| **MCP Server URL** | Default `https://mcp.pfx.ch/api/server`. Self-host example: `http://127.0.0.1:9080/api/server` |
| **Selfhost License** | Optional. Only if Go has no process license file — `pfx1.…` sent as `X-Pfx-License` |
| Proffix URL / port / database / user / password | REST login (or empty user + login token as password) |
| Response format | `json` (default) or `toon` |

The plugin stores nothing in git. Privacy: https://mcp.pfx.ch/datenschutz.html · Terms: https://mcp.pfx.ch/nutzungsbedingungen.html · Support: https://mcp.pfx.ch/#kontakt

## Skills

Only `skills/get-started/` (API-key + Proffix header setup). Domain workflows live on the MCP server (`prompts` / `resources`); do not add package Domain-Skills.

## Self-host notes

- Point **MCP Server URL** at your Go listen address + `/api/server`.
- ChatGPT store plugin and `pfx-mcp-remote` stay cloud-only and cannot use this URL.
- Go self-host does not expose Streamable HTTP / OAuth; keep classic `POST /api/server`.
