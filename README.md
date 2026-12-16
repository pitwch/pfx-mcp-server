# pfx MCP Server for Forterro Proffix Px5

**English** · [Deutsch](README.de.md)

pfx MCP connects an assistant (Claude, Cursor, ChatGPT, …) to your Forterro Proffix Px5.

```text
Assistant → pfx MCP → your Proffix
```

This repository is the **public client bridge and assistant packages**. The Proffix MCP implementation runs on [mcp.pfx.ch](https://mcp.pfx.ch) (or your self-hosted Go binary). You do not install Proffix into the assistant.

Version **1.1.16** · Node.js **18+** · [MIT](LICENSE)

## Which path?

There are **two** connection models. Pick one:

| Path | When | How |
| --- | --- | --- |
| **A. Cloud (OAuth)** | ChatGPT, Claude.ai, Claude Directory / remote | Sign-in on mcp.pfx.ch — no passwords in the client config |
| **B. Local bridge** | Claude Desktop, Cursor, Gemini CLI, **self-hosted Go** | [mcp-http-bridge.js](mcp-http-bridge.js) or MCPB → `POST …/api/server` |

Self-host uses path **B** only (classic JSON-RPC). It does **not** use Streamable HTTP / OAuth. ChatGPT and the Claude remote plugin stay on path **A** (cloud only).

---

## A. Cloud (recommended for ChatGPT & Claude.ai)

### ChatGPT (approved store plugin)

Use the **approved** ChatGPT connector (store listing). Do not retarget it to a self-hosted URL.

- Store: [Proffix Px5 on ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6aed997b3dd08191911079ba4ffe6228)
- Package mirror: [pfx-proffix-chatgpt.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt.zip) (CDN fallback: […-0.2.5.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt-0.2.5.zip))
- Setup steps: [mcp.pfx.ch/ai-clients.html](https://mcp.pfx.ch/ai-clients.html)

**Maintainers:** treat the ChatGPT package / store listing as a freeze zone — no endpoint, OAuth, or skill changes without an explicit store/review reason.

### Claude on the web / Claude Code (remote)

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-remote@pfx-mcp-server
```

Or add `https://mcp.pfx.ch/api/chatgpt/mcp` as a custom connector. Claude opens the sign-in page. The plugin stores no password.

You need a [pfx API key](https://mcp.pfx.ch) and your Proffix REST login (entered on the secure connect page).

---

## B. Local bridge (Desktop, Cursor, self-host)

You need:

1. A pfx API key ([mcp.pfx.ch](https://mcp.pfx.ch)) — or the `apiKey` of your self-hosted instance
2. Proffix REST: URL, port, database, user, password or login token

Then try: “Show addresses in Zurich.”

### Claude Desktop (MCPB)

1. Download [pfx-mcp-server.mcpb](https://github.com/pitwch/pfx-mcp-server/releases/latest/download/pfx-mcp-server.mcpb).
2. Double-click the file or drag it into the Claude window. Or: Settings → Desktop app → Extensions "Manage" → Advanced settings → Install extension… (older versions: Settings → Extensions → Advanced) → choose the file.
3. Enter API key and Proffix login (key only, no `Bearer`). Optional: **MCP Server URL** / **Selfhost License** for Go on LAN.
4. Restart Claude.

Install warning: [SECURITY_INFO.md](SECURITY_INFO.md).

`.mcpb` (formerly `.dxt`) is still Anthropic's supported way to install a local extension yourself. Only the listing in the public extension directory is deprecated: it no longer accepts MCPB submissions, and local servers go through plugins there. We therefore distribute the file directly from GitHub. Team/Enterprise organizations can block `.mcpb` installs or restrict them with an allowlist; then an organization owner uploads the file under Organization settings → Connectors → Desktop, or you use path **A** (remote connector).

### Cursor, Gemini CLI, and other stdio clients

Canonical bridge: [mcp-http-bridge.js](mcp-http-bridge.js) (root of this repo).

```json
{
  "mcpServers": {
    "pfx-mcp": {
      "command": "node",
      "args": ["C:\\path\\to\\mcp-http-bridge.js", "https://mcp.pfx.ch/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer YOUR_API_KEY",
        "PROFFIX_USERNAME": "rest-user",
        "PROFFIX_PASSWORD": "rest-password",
        "PROFFIX_URL": "https://your-proffix.example",
        "PROFFIX_PORT": "YOUR_PORT",
        "PROFFIX_DATABASE": "YOUR_DB",
        "RESPONSE_FORMAT": "json"
      }
    }
  }
}
```

On macOS/Linux, fix the path in `args`. With a login token, leave `PROFFIX_USERNAME` empty and put the token in `PROFFIX_PASSWORD`.

### Self-hosted Go (same Mac / LAN)

Point the **same** bridge at your Go instance (`POST /api/server` — not Streamable/OAuth):

```json
{
  "mcpServers": {
    "pfx-mcp-selfhost": {
      "command": "node",
      "args": ["C:\\path\\to\\mcp-http-bridge.js", "http://127.0.0.1:9080/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer LOCAL_API_KEY",
        "PFX_LICENSE": "pfx1.…",
        "PROFFIX_USERNAME": "rest-user",
        "PROFFIX_PASSWORD": "rest-password",
        "PROFFIX_URL": "https://your-proffix.example",
        "PROFFIX_PORT": "YOUR_PORT",
        "PROFFIX_DATABASE": "YOUR_DB"
      }
    }
  }
}
```

`PFX_LICENSE` only if the Go process has no license file. The Go binary is **not** in this repository (see [mcp.pfx.ch](https://mcp.pfx.ch) / your PITW delivery). ChatGPT and `pfx-mcp-remote` cannot target self-host.

### Claude Code (local bridge — stdio / self-host)

Prefer **remote** (`pfx-mcp-remote`) for cloud. Use the local plugin when you need stdio, custom server URL, or self-host:

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-server@pfx-mcp-server
```

Node.js 18+ on `PATH`. Configure API key, Proffix fields, optional **MCP Server URL** and **Selfhost License**.

---

## Credentials

| Field | Meaning |
| --- | --- |
| API key | Hosted key from [mcp.pfx.ch](https://mcp.pfx.ch), or self-host instance `apiKey`. Bridge sends `Authorization: Bearer <key>`. |
| `PROFFIX_URL` / `PORT` / `DATABASE` | Your Proffix REST instance |
| `PROFFIX_USERNAME` / `PASSWORD` | User and password, or empty user + login token as password |
| `PFX_LICENSE` | Self-host only, when no process license file |
| `RESPONSE_FORMAT` | `json` (default) or `toon` |

Do not paste keys or passwords into the chat.

## Tools

After connect, the client lists server tools (`px_*`). Examples: open debtors, article search, addresses changed this week. Creates/updates/deletes need confirmation and follow the Proffix user’s rights. Legacy `proffix_*` tools need `X-Legacy-Mode: 1`.

## Security & privacy

The bridge talks only to the server URL you set (default `https://mcp.pfx.ch/api/server`), forwards API key and Proffix login as headers, stores no Proffix records, logs to stderr (or `PFX_MCP_LOG_FILE`). Details: [SECURITY_INFO.md](SECURITY_INFO.md).

Privacy: [datenschutz](https://mcp.pfx.ch/datenschutz.html) · Terms: [nutzungsbedingungen](https://mcp.pfx.ch/nutzungsbedingungen.html).

## This repository vs the server

- **Here:** stdio bridge, Claude plugins, MCPB, ChatGPT zip mirror, registry metadata.
- **Not here:** hosted PHP MCP, Go self-host binary, OAuth/Streamable stack (cloud only).

```bash
node mcp-http-bridge.js https://mcp.pfx.ch/api/server
```

Build MCPB: [README-BUILD.md](README-BUILD.md).

## Help

- [mcp.pfx.ch](https://mcp.pfx.ch) · [Client setup](https://mcp.pfx.ch/ai-clients.html) · [Debug](https://mcp.pfx.ch/debug.html) · [Support](https://mcp.pfx.ch/support)
- [support@pfx.ch](mailto:support@pfx.ch) · Security: [security@pfx.ch](mailto:security@pfx.ch)
- [Server version](https://mcp.pfx.ch/api/version) · [GitHub issues](https://github.com/pitwch/pfx-mcp-server/issues)
