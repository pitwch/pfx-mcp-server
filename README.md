# pfx MCP Server for Forterro Proffix Px5

**English** · [Deutsch](README.de.md)

pfx MCP connects an assistant such as Claude, Cursor, or ChatGPT to your Forterro Proffix Px5. You ask in ordinary language. The assistant reads or updates that Proffix through the hosted service at [mcp.pfx.ch](https://mcp.pfx.ch).

```text
Assistant → pfx MCP (mcp.pfx.ch) → your Proffix
```

This repository is the public client bridge and the packages for those assistants. The server runs on mcp.pfx.ch. You do not install Proffix into the assistant.

Version **1.1.16** · Node.js **18+** · [MIT](LICENSE)

## Start

You need two things:

1. A pfx API key. Get it at [mcp.pfx.ch](https://mcp.pfx.ch).
2. The REST login of your Proffix: address, port (set when the Proffix REST API instance was installed), database, user, and password or login token.

Connect one client below, then try: “Show addresses in Zurich.”

### Claude on the web, or Claude Code (remote)

The remote connector signs you in on mcp.pfx.ch. The plugin stores no password.

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-remote@pfx-mcp-server
```

You can also add `https://mcp.pfx.ch/api/chatgpt/mcp` as a custom connector. Claude opens the sign-in page.

### Claude Desktop

1. Download [pfx-mcp-server.mcpb](https://github.com/pitwch/pfx-mcp-server/releases/latest/download/pfx-mcp-server.mcpb).
2. In Claude: Settings → Extensions → Advanced settings → Install extension… → choose the file.
3. Enter the API key and your Proffix login. The key field is the key only, without `Bearer`.
4. Restart Claude.

Claude Desktop may show a warning during install. [SECURITY_INFO.md](SECURITY_INFO.md) explains what the bridge actually does.

### Cursor, Gemini CLI, and other local clients

Use [mcp-http-bridge.js](mcp-http-bridge.js) from this repository. More clients: [mcp.pfx.ch/ai-clients.html](https://mcp.pfx.ch/ai-clients.html).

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

On macOS and Linux, change the path in `args`. With a login token, leave `PROFFIX_USERNAME` empty and put the token in `PROFFIX_PASSWORD`.

### Self-hosted Go (same Mac / LAN)

Point the local bridge at your Go instance. Use the instance `apiKey`; set `PFX_LICENSE` when the process has no license file:

```json
{
  "mcpServers": {
    "pfx-mcp-selfhost": {
      "command": "node",
      "args": ["C:\\path\\to\\mcp-http-bridge.js", "http://127.0.0.1:9080/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer LOCAL_API_KEY",
        "PFX_LICENSE": "pfx1.…",
        "PFX_PROFILE_GROUPS": "Nord,Sued",
        "PFX_PROFILE_GROUPS_EXCLUDE": "Demo",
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

Claude Desktop/Code plugins expose **MCP Server URL** and optional **Selfhost License**. Remote Claude and ChatGPT stay cloud-only (OAuth on mcp.pfx.ch).

### Claude Code (local bridge)

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-server@pfx-mcp-server
```

Node.js 18 or newer must be on `PATH`. Claude asks for the API key and the Proffix login.

### ChatGPT

Plugin package (latest): [pfx-proffix-chatgpt.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt.zip). If a CDN serves an older build, use [pfx-proffix-chatgpt-0.2.5.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt-0.2.5.zip).

ChatGPT’s own setup steps are on [the client page](https://mcp.pfx.ch/ai-clients.html).

## API key and Proffix login

| Field | Meaning |
| --- | --- |
| API key | From [mcp.pfx.ch](https://mcp.pfx.ch). The bridge sends `Authorization: Bearer <key>`. In Claude Desktop, enter the key only. |
| `PROFFIX_URL` | Address of your Proffix |
| `PROFFIX_PORT` | REST port of your Proffix REST API instance (chosen at install) |
| `PROFFIX_DATABASE` | Database / company |
| `PROFFIX_USERNAME` | User. Empty when you use a login token. |
| `PROFFIX_PASSWORD` | Password or login token |
| `RESPONSE_FORMAT` | `json` or `toon` (optional, default `json`) |

`toon` is a shorter rendering of the same data. One call can still set `format` on its own.

The key and the password stay in the client configuration or on the sign-in page. Do not paste them into the chat.

## Tools

After the client connects, it lists the tools the hosted server offers. Examples:

- “Show open debtors.”
- “Search articles with laptop in the name.”
- “Which addresses changed this week?”

That covers addresses, articles, stock, debtors, creditors, orders, and lists, among other things. The usual tools are named `px_*`. Older `proffix_*` tools need the header `X-Legacy-Mode: 1`.

Reads, creates, updates, and deletes follow the rights of the Proffix user you connect. Confirm creates, updates, and deletes before the assistant runs them.

## Security

The bridge in this repository:

- Talks only to the server URL you set (default `https://mcp.pfx.ch/api/server`)
- Forwards the API key and the Proffix login as HTTP headers
- Does not store Proffix records
- Logs to stderr, and to a file only when `PFX_MCP_LOG_FILE` is set

[SECURITY_INFO.md](SECURITY_INFO.md) covers the Claude Desktop install warning.

## Privacy

Privacy policy: [https://mcp.pfx.ch/datenschutz.html](https://mcp.pfx.ch/datenschutz.html) (same text at [https://mcp.pfx.ch/privacy](https://mcp.pfx.ch/privacy)).

What this bridge sends to mcp.pfx.ch:

- The API key
- Proffix address, port, database, user, and password or login token
- The assistant’s tool request

What this bridge does not send: local files, browser data, or other programs. It keeps no copy of the Proffix reply.

The hosted service describes collection, use, recipients, retention, and a contact address in the privacy policy. Terms: [https://mcp.pfx.ch/nutzungsbedingungen.html](https://mcp.pfx.ch/nutzungsbedingungen.html) ([https://mcp.pfx.ch/terms](https://mcp.pfx.ch/terms)).

## Self-hosting and the bridge

This repository contains the stdio bridge and the client packages. It does not contain the hosted Proffix MCP implementation.

The bridge reads JSON-RPC from stdin and `POST`s each message to the server URL. The default is `https://mcp.pfx.ch/api/server`. Pass another URL as the first argument, or set `MCP_SERVER_URL`, when you run a compatible endpoint yourself.

```bash
node mcp-http-bridge.js https://mcp.pfx.ch/api/server
```

Multiple companies (e.g. fiduciary / 100+ mandants): the bridge itself carries one `PROFFIX_*` connection. Multi-profile belongs in the backend — draft: [docs/self-hosted-multi-profile.md](docs/self-hosted-multi-profile.md).

How to build the Claude Desktop package: [README-BUILD.md](README-BUILD.md).

## Help

- [mcp.pfx.ch](https://mcp.pfx.ch) — product site and API key
- [Client setup](https://mcp.pfx.ch/ai-clients.html)
- [Test the connection](https://mcp.pfx.ch/debug.html)
- [Support](https://mcp.pfx.ch/support)
- [support@pfx.ch](mailto:support@pfx.ch)
- Security: [security@pfx.ch](mailto:security@pfx.ch)
- [Server version](https://mcp.pfx.ch/api/version)
- [GitHub issues](https://github.com/pitwch/pfx-mcp-server/issues)
