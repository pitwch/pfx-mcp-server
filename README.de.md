# pfx MCP Server für Forterro Proffix Px5

[English](README.md) · **Deutsch**

pfx MCP verbindet einen Assistenten (Claude, Cursor, ChatGPT, …) mit Ihrem Forterro Proffix Px5.

```text
Assistent → pfx MCP → Ihr Proffix
```

Dieses Repository ist die **öffentliche Client-Bridge und die Assistenten-Pakete**. Die Proffix-MCP-Implementierung läuft auf [mcp.pfx.ch](https://mcp.pfx.ch) (oder Ihrem Self-hosted-Go-Binary). Proffix wird nicht in den Assistenten installiert.

Version **1.1.16** · Node.js **18+** · [MIT](LICENSE)

## Welcher Pfad?

Es gibt **zwei** Verbindungsmodelle:

| Pfad | Wann | Wie |
| --- | --- | --- |
| **A. Cloud (OAuth)** | ChatGPT, Claude.ai, Claude Directory / Remote | Anmeldung auf mcp.pfx.ch — keine Passwörter in der Client-Config |
| **B. Lokale Bridge** | Claude Desktop, Cursor, Gemini CLI, **Self-hosted Go** | [mcp-http-bridge.js](mcp-http-bridge.js) oder MCPB → `POST …/api/server` |

Self-host nutzt nur Pfad **B** (klassisches JSON-RPC). **Kein** Streamable HTTP / OAuth. ChatGPT und das Claude-Remote-Plugin bleiben auf Pfad **A** (nur Cloud).

---

## A. Cloud (empfohlen für ChatGPT & Claude.ai)

### ChatGPT (genehmigtes Store-Plugin)

Den **genehmigten** ChatGPT-Connector nutzen. Nicht auf eine Self-host-URL umbiegen.

- Store: [Proffix Px5 auf ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6aed997b3dd08191911079ba4ffe6228)
- Paket-Spiegel: [pfx-proffix-chatgpt.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt.zip) (CDN-Fallback: […-0.2.5.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt-0.2.5.zip))
- Schritte: [mcp.pfx.ch/ai-clients.html](https://mcp.pfx.ch/ai-clients.html)

**Maintainer:** ChatGPT-Paket / Store-Listing als Freeze-Zone behandeln — keine Endpoint-, OAuth- oder Skill-Änderungen ohne expliziten Store-/Review-Grund.

### Claude im Web / Claude Code (Remote)

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-remote@pfx-mcp-server
```

Oder `https://mcp.pfx.ch/api/chatgpt/mcp` als eigenen Connector eintragen. Claude öffnet die Anmeldeseite. Das Plugin speichert kein Passwort.

Sie brauchen einen [pfx-API-Key](https://mcp.pfx.ch) und den Proffix-REST-Zugang (auf der sicheren Connect-Seite).

---

## B. Lokale Bridge (Desktop, Cursor, Self-host)

Sie brauchen:

1. Einen pfx-API-Key ([mcp.pfx.ch](https://mcp.pfx.ch)) — oder den `apiKey` Ihrer Self-host-Instanz
2. Proffix-REST: URL, Port, Datenbank, Benutzer, Passwort oder Login-Token

Dann: «Zeige Adressen aus Zürich.»

### Claude Desktop (MCPB)

1. [pfx-mcp-server.mcpb](https://github.com/pitwch/pfx-mcp-server/releases/latest/download/pfx-mcp-server.mcpb) herunterladen.
2. Datei per Doppelklick öffnen oder ins Claude-Fenster ziehen. Alternativ: Einstellungen → Desktop-App → Erweiterungen «Verwalten» → Erweiterte Einstellungen → Erweiterung installieren… (ältere Versionen: Einstellungen → Erweiterungen → Erweitert) → Datei wählen.
3. API-Key und Proffix-Zugang eintragen (nur Key, ohne `Bearer`). Optional: **MCP Server URL** / **Selfhost-Lizenz** für Go im LAN.
4. Claude neu starten.

Installationswarnung: [SECURITY_INFO.md](SECURITY_INFO.md).

`.mcpb` (früher `.dxt`) ist bei Anthropic weiterhin der unterstützte Weg für eine selbst installierte lokale Erweiterung. Veraltet ist nur der Eintrag im öffentlichen Erweiterungsverzeichnis: Es nimmt keine MCPB mehr an, lokale Server laufen dort über Plugins. Wir verteilen die Datei deshalb direkt über GitHub. Team-/Enterprise-Organisationen können `.mcpb`-Installationen sperren oder per Allowlist beschränken. Dann lädt der Organisations-Owner die Datei unter Organisationseinstellungen → Connectors → Desktop hoch, oder Sie nutzen Pfad **A** (Remote-Connector).

### Cursor, Gemini CLI und andere stdio-Clients

Kanonische Bridge: [mcp-http-bridge.js](mcp-http-bridge.js) (Repo-Root).

```json
{
  "mcpServers": {
    "pfx-mcp": {
      "command": "node",
      "args": ["C:\\pfad\\zu\\mcp-http-bridge.js", "https://mcp.pfx.ch/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer IHR_API_KEY",
        "PROFFIX_USERNAME": "rest-user",
        "PROFFIX_PASSWORD": "rest-passwort",
        "PROFFIX_URL": "https://ihr-proffix.example",
        "PROFFIX_PORT": "IHR_PORT",
        "PROFFIX_DATABASE": "IHRE_DB",
        "RESPONSE_FORMAT": "json"
      }
    }
  }
}
```

Unter macOS/Linux den Pfad in `args` anpassen. Mit Login-Token: `PROFFIX_USERNAME` leer, Token als `PROFFIX_PASSWORD`.

### Self-hosted Go (gleicher Mac / LAN)

Dieselbe Bridge auf die Go-Instanz (`POST /api/server` — kein Streamable/OAuth):

```json
{
  "mcpServers": {
    "pfx-mcp-selfhost": {
      "command": "node",
      "args": ["C:\\pfad\\zu\\mcp-http-bridge.js", "http://127.0.0.1:9080/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer LOKALER_API_KEY",
        "PFX_LICENSE": "pfx1.…",
        "PROFFIX_USERNAME": "rest-user",
        "PROFFIX_PASSWORD": "rest-passwort",
        "PROFFIX_URL": "https://ihr-proffix.example",
        "PROFFIX_PORT": "IHR_PORT",
        "PROFFIX_DATABASE": "IHRE_DB"
      }
    }
  }
}
```

`PFX_LICENSE` nur, wenn der Go-Prozess keine Lizenzdatei hat. Das Go-Binary liegt **nicht** in diesem Repository. ChatGPT und `pfx-mcp-remote` können Self-host nicht ansteuern.

### Claude Code (lokale Bridge — stdio / Self-host)

Für Cloud bevorzugt **Remote** (`pfx-mcp-remote`). Lokales Plugin bei stdio, eigener Server-URL oder Self-host:

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-server@pfx-mcp-server
```

Node.js 18+ auf `PATH`. API-Key, Proffix-Felder, optional **MCP Server URL** und **Selfhost-Lizenz**.

---

## Zugangsdaten

| Angabe | Bedeutung |
| --- | --- |
| API-Key | Cloud-Key von [mcp.pfx.ch](https://mcp.pfx.ch) oder Self-host-`apiKey`. Bridge sendet `Authorization: Bearer <key>`. |
| `PROFFIX_URL` / `PORT` / `DATABASE` | Ihre Proffix-REST-Instanz |
| `PROFFIX_USERNAME` / `PASSWORD` | Benutzer und Passwort, oder leerer User + Login-Token als Passwort |
| `PFX_LICENSE` | Nur Self-host, ohne Prozess-Lizenzdatei |
| `RESPONSE_FORMAT` | `json` (Standard) oder `toon` |

Keys und Passwörter nicht in den Chat kopieren.

## Tools

Nach dem Verbinden listet der Client die Server-Tools (`px_*`). Anlegen/Ändern/Löschen bestätigen; Rechte folgen dem Proffix-Benutzer. Legacy `proffix_*` braucht `X-Legacy-Mode: 1`.

## Sicherheit & Datenschutz

Die Bridge spricht nur die gesetzte Server-URL an (Standard `https://mcp.pfx.ch/api/server`), leitet Key und Proffix-Zugang als Header weiter, speichert keine Proffix-Daten. Details: [SECURITY_INFO.md](SECURITY_INFO.md).

Datenschutz: [datenschutz](https://mcp.pfx.ch/datenschutz.html) · Nutzungsbedingungen: [nutzungsbedingungen](https://mcp.pfx.ch/nutzungsbedingungen.html).

## Dieses Repository vs. Server

- **Hier:** stdio-Bridge, Claude-Plugins, MCPB, ChatGPT-ZIP-Spiegel, Registry-Metadaten.
- **Nicht hier:** gehostetes PHP-MCP, Go-Selfhost-Binary, OAuth/Streamable-Stack (nur Cloud).

```bash
node mcp-http-bridge.js https://mcp.pfx.ch/api/server
```

MCPB bauen: [README-BUILD.md](README-BUILD.md).

## Hilfe

- [mcp.pfx.ch](https://mcp.pfx.ch) · [Client-Setup](https://mcp.pfx.ch/ai-clients.html) · [Debug](https://mcp.pfx.ch/debug.html) · [Support](https://mcp.pfx.ch/support)
- [support@pfx.ch](mailto:support@pfx.ch) · Sicherheit: [security@pfx.ch](mailto:security@pfx.ch)
- [Server-Version](https://mcp.pfx.ch/api/version) · [GitHub Issues](https://github.com/pitwch/pfx-mcp-server/issues)
