# pfx MCP Server für Forterro Proffix Px5

[English](README.md) · **Deutsch**

pfx MCP verbindet einen Assistenten wie Claude, Cursor oder ChatGPT mit Ihrem Forterro Proffix Px5. Sie fragen in normaler Sprache. Der Assistent liest oder ändert dieses Proffix über den gehosteten Dienst auf [mcp.pfx.ch](https://mcp.pfx.ch).

```text
Assistent → pfx MCP (mcp.pfx.ch) → Ihr Proffix
```

Dieses Repository ist die öffentliche Client-Bridge und die Pakete für diese Assistenten. Der Server läuft auf mcp.pfx.ch. Proffix wird nicht in den Assistenten installiert.

Version **1.1.16** · Node.js **18+** · [MIT](LICENSE)

## Start

Sie brauchen zwei Dinge:

1. Einen pfx-API-Key. Sie erhalten ihn auf [mcp.pfx.ch](https://mcp.pfx.ch).
2. Die REST-Zugangsdaten Ihres Proffix: Adresse, Port (bei Installation der Proffix-REST-API-Instanz festgelegt), Datenbank, Benutzer und Passwort oder Login-Token.

Verbinden Sie einen Client und versuchen Sie: «Zeige Adressen aus Zürich.»

### Claude im Web oder Claude Code (Remote)

Der Remote-Connector meldet Sie auf mcp.pfx.ch an. Das Plugin speichert kein Passwort.

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-remote@pfx-mcp-server
```

Sie können auch `https://mcp.pfx.ch/api/chatgpt/mcp` als eigenen Connector eintragen. Claude öffnet die Anmeldeseite.

### Claude Desktop

1. [pfx-mcp-server.mcpb](https://github.com/pitwch/pfx-mcp-server/releases/latest/download/pfx-mcp-server.mcpb) herunterladen.
2. In Claude: Einstellungen → Erweiterungen → Erweiterte Einstellungen → Erweiterung installieren… → Datei wählen.
3. API-Key und Proffix-Zugang eintragen. Im Feld steht nur der Key, ohne `Bearer`.
4. Claude neu starten.

Bei der Installation kann eine Warnung erscheinen. Was die Bridge tut, steht in [SECURITY_INFO.md](SECURITY_INFO.md).

### Cursor, Gemini CLI und andere lokale Clients

[mcp-http-bridge.js](mcp-http-bridge.js) aus diesem Repository verwenden. Weitere Clients: [mcp.pfx.ch/ai-clients.html](https://mcp.pfx.ch/ai-clients.html).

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

Unter macOS und Linux den Pfad in `args` anpassen. Wer einen Login-Token nutzt, lässt `PROFFIX_USERNAME` leer und setzt den Token als `PROFFIX_PASSWORD`.

### Self-hosted Go (gleicher Mac / LAN)

Die lokale Bridge spricht auch den Go-Dienst an. URL und optional Lizenz setzen; API-Key = `apiKey` der Instanz:

```json
{
  "mcpServers": {
    "pfx-mcp-selfhost": {
      "command": "node",
      "args": ["C:\\pfad\\zu\\mcp-http-bridge.js", "http://127.0.0.1:9080/api/server"],
      "env": {
        "HTTP_AUTHORIZATION": "Bearer LOKALER_API_KEY",
        "PFX_LICENSE": "pfx1.…",
        "PFX_PROFILE_GROUPS": "Nord,Sued",
        "PFX_PROFILE_GROUPS_EXCLUDE": "Demo",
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

`PFX_LICENSE` nur nötig, wenn der Go-Prozess keine Lizenzdatei geladen hat. Claude Desktop/Code: Felder **MCP Server URL** und **Selfhost-Lizenz**. Remote-Connector und ChatGPT bleiben cloud-only (OAuth auf mcp.pfx.ch).

### Claude Code (lokale Bridge)

```bash
claude plugin marketplace add pitwch/pfx-mcp-server
claude plugin install pfx-mcp-server@pfx-mcp-server
```

Node.js 18 oder neuer muss auf `PATH` liegen. Claude fragt nach dem API-Key und dem Proffix-Zugang.

### ChatGPT

Plugin-Paket (aktuell): [pfx-proffix-chatgpt.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt.zip). Wenn ein CDN einen älteren Stand ausliefert: [pfx-proffix-chatgpt-0.2.5.zip](https://github.com/pitwch/pfx-mcp-server/raw/main/downloads/pfx-proffix-chatgpt-0.2.5.zip).

Die eigenen Schritte von ChatGPT stehen auf der [Client-Seite](https://mcp.pfx.ch/ai-clients.html).

## API-Key und Proffix-Zugang

| Angabe | Bedeutung |
| --- | --- |
| API-Key | Von [mcp.pfx.ch](https://mcp.pfx.ch). Die Bridge sendet `Authorization: Bearer <key>`. In Claude Desktop nur den Key eintragen. |
| `PROFFIX_URL` | Adresse Ihres Proffix |
| `PROFFIX_PORT` | REST-Port Ihrer Proffix-REST-API-Instanz (bei Installation festgelegt) |
| `PROFFIX_DATABASE` | Datenbank / Mandant |
| `PROFFIX_USERNAME` | Benutzer. Leer, wenn Sie einen Login-Token nutzen. |
| `PROFFIX_PASSWORD` | Passwort oder Login-Token |
| `RESPONSE_FORMAT` | `json` oder `toon` (optional, Standard `json`) |

`toon` ist eine kürzere Darstellung derselben Daten. Eine einzelne Abfrage kann `format` weiterhin selbst setzen.

Key und Passwort bleiben in der Client-Konfiguration oder auf der Anmeldeseite. Nicht in den Chat kopieren.

## Tools

Nach dem Verbinden listet der Client die Tools des gehosteten Servers. Beispiele:

- «Zeige offene Debitoren.»
- «Suche Artikel mit Laptop im Namen.»
- «Welche Adressen haben sich diese Woche geändert?»

Abgedeckt sind unter anderem Adressen, Artikel, Lager, Debitoren, Kreditoren, Aufträge und Listen. Die üblichen Tools heissen `px_*`. Ältere `proffix_*`-Tools brauchen den Header `X-Legacy-Mode: 1`.

Lesen, Anlegen, Ändern und Löschen folgen den Rechten des verbundenen Proffix-Benutzers. Anlegen, Ändern und Löschen erst bestätigen, bevor der Assistent sie ausführt.

## Sicherheit

Die Bridge in diesem Repository:

- Spricht nur mit der gesetzten Server-URL (Standard `https://mcp.pfx.ch/api/server`)
- Leitet API-Key und Proffix-Zugang als HTTP-Header weiter
- Speichert keine Proffix-Daten
- Schreibt Logs nach stderr, und in eine Datei nur wenn `PFX_MCP_LOG_FILE` gesetzt ist

Die Installationswarnung von Claude Desktop erklärt [SECURITY_INFO.md](SECURITY_INFO.md).

## Datenschutz

Datenschutzerklärung: [https://mcp.pfx.ch/datenschutz.html](https://mcp.pfx.ch/datenschutz.html) (derselbe Text unter [https://mcp.pfx.ch/privacy](https://mcp.pfx.ch/privacy)).

Was diese Bridge an mcp.pfx.ch sendet:

- Den API-Key
- Proffix-Adresse, Port, Datenbank, Benutzer und Passwort oder Login-Token
- Die Tool-Anfrage des Assistenten

Was diese Bridge nicht sendet: lokale Dateien, Browserdaten oder andere Programme. Sie behält keine Kopie der Proffix-Antwort.

Der gehostete Dienst beschreibt Erhebung, Verwendung, Empfänger, Aufbewahrung und eine Kontaktadresse in der Datenschutzerklärung. Nutzungsbedingungen: [https://mcp.pfx.ch/nutzungsbedingungen.html](https://mcp.pfx.ch/nutzungsbedingungen.html) ([https://mcp.pfx.ch/terms](https://mcp.pfx.ch/terms)).

## Self-Hosting und Bridge

Dieses Repository enthält die stdio-Bridge und die Client-Pakete. Die gehostete Proffix-MCP-Implementierung ist nicht enthalten.

Die Bridge liest JSON-RPC von stdin und sendet jede Meldung per `POST` an die Server-URL. Standard ist `https://mcp.pfx.ch/api/server`. Eine andere URL geben Sie als erstes Argument oder über `MCP_SERVER_URL` an, wenn Sie einen kompatiblen Endpunkt selbst betreiben.

```bash
node mcp-http-bridge.js https://mcp.pfx.ch/api/server
```

Mehrere Mandanten (Treuhand, 100+): die Bridge selbst hat nur eine `PROFFIX_*`-Verbindung. Multi-Profil gehört ins Backend — Entwurf: [docs/self-hosted-multi-profile.md](docs/self-hosted-multi-profile.md).

Das Claude-Desktop-Paket bauen: [README-BUILD.md](README-BUILD.md).

## Hilfe

- [mcp.pfx.ch](https://mcp.pfx.ch) — Produktseite und API-Key
- [Client-Setup](https://mcp.pfx.ch/ai-clients.html)
- [Verbindung testen](https://mcp.pfx.ch/debug.html)
- [Support](https://mcp.pfx.ch/support)
- [support@pfx.ch](mailto:support@pfx.ch)
- Sicherheit: [security@pfx.ch](mailto:security@pfx.ch)
- [Server-Version](https://mcp.pfx.ch/api/version)
- [GitHub Issues](https://github.com/pitwch/pfx-mcp-server/issues)
