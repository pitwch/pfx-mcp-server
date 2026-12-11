# Self-hosted Multi-Mandant: Datenmodell & MCP-Contract

Status: **Accepted (v1 decisions locked)** · Zielgruppe: Backend Self-hosted Go (`pitw/mcp-proffix`) / Treuhand (100+ Mandanten)  
Kompatibel mit dem gehosteten Profil-Modell auf `mcp.pfx.ch` (ChatGPT/OAuth).

Dieses Dokument spezifiziert, wie Self-hosted **dieselbe Multi-Profil-Abstraktion** wie Hosted bekommt — ohne N MCP-Server-Einträge im Client.

---

## 1. Ziele und Nicht-Ziele

### Ziele

- Ein MCP-Endpunkt, viele Mandanten (Profile).
- Gleiche Agent-Tools wie Hosted: `list_*`, `set_active_*`, `call_on_profile`, `compare_profiles`.
- Skalierung auf **100+ Mandanten** (Treuhand): Suche, Gruppen, Bulk-Import — keine volle Liste im Prompt.
- Secrets nie im Chat und nie in Tool-Argumenten.
- Session-scoped aktiver Mandant bei Multi-User.
- Bridge (`mcp-http-bridge.js`) bleibt dünn: nur URL + Auth zum Backend.

### Nicht-Ziele

- Automatisches Copy/Sync zwischen Mandanten.
- Ein MCP-Server-Prozess **pro** Mandant.
- Secrets in Client-Env für alle 100 Mandanten.
- Änderung der öffentlichen Bridge-API in v1 (außer optionalem Hinweis in der Doku).

---

## 2. Architekturüberblick

```text
Assistent
  → Bridge / HTTP-Client (ein Server)
    → Self-hosted MCP Backend
         ├─ Profile Store (Metadaten)
         ├─ Secret Store (verschlüsselt)
         ├─ Session State (activeProfileId)
         └─ Proffix REST Client (Login-Cache pro Profil)
              → Proffix Px5 (URL/Port/Database je Profil)
```

**Hosted-Parität:** Dieselben Tool-Namen und Semantik. Self-hosted ergänzt Tools, die bei 100+ Mandanten nötig sind (`search_connection_profiles`, `import_connection_profiles`).

---

## 3. Datenmodell

### 3.1 `ConnectionTemplate` (optional, empfohlen für Treuhand)

Gemeinsame Host-/Login-Basis, wenn viele Mandanten dieselbe Instanz und denselben REST-User teilen.

| Feld | Typ | Beschreibung |
| --- | --- | --- |
| `id` | `string` | z.B. `tpl_…` |
| `name` | `string` | Anzeigename, z.B. „Px5 Hauptinstanz“ |
| `url` | `string` | Proffix-Basis-URL |
| `port` | `string` | REST-Port (oft `11011`) |
| `username` | `string` | REST-Benutzer; leer bei Login-Token |
| `secretId` | `string` | Verweis auf Secret Store |
| `defaultReadOnly` | `boolean` | Default für neue Profile aus diesem Template |
| `createdAt` / `updatedAt` | `number` | Unix epoch seconds |

### 3.2 `ConnectionProfile`

| Feld | Typ | Beschreibung |
| --- | --- | --- |
| `id` | `string` | z.B. `prf_…` (stabil, öffentlich in Tools) |
| `name` | `string` | Anzeigename (Firma / Mandant) |
| `group` | `string` | Frei: Kunde, Team, Filiale, „Treuhand A“ |
| `tags` | `string[]` | Optional, für Filter |
| `url` | `string` | Host; wenn `templateId` gesetzt, darf leer sein → Template |
| `port` | `string` | Port; analog Template-Fallback |
| `database` | `string` | **Mandant / Datenbank** (Pflicht) |
| `username` | `string` | Override oder von Template |
| `templateId` | `string \| null` | Optionaler Template-Verweis |
| `secretId` | `string \| null` | Eigenes Secret; sonst Secret des Templates |
| `readOnly` | `boolean` | Erzwingt nur Lese-Tools / blockiert Writes |
| `externalKey` | `string \| null` | Import-Schlüssel (z.B. Kunden-Nr.), unique pro Tenant |
| `disabled` | `boolean` | Soft-delete / Pause ohne Löschen |
| `createdAt` / `updatedAt` | `number` | Unix epoch seconds |
| `lastUsedAt` | `number \| null` | Für Sortierung „zuletzt genutzt“ |

**Auflösung der Verbindungsdaten** (Runtime):

1. Profile-Felder überschreiben Template-Felder.
2. `database` kommt immer vom Profil.
3. Secret: `profile.secretId` → sonst `template.secretId` → Fehler `secret_missing`.

### 3.3 `Secret`

| Feld | Typ | Beschreibung |
| --- | --- | --- |
| `id` | `string` | `sec_…` |
| `ciphertext` | `bytes` | Envelope: AES-256-GCM (DEK + Payload), analog Hosted |
| `keyId` | `string` | KEK-Version (`v1`, …) für Rotation |
| `kind` | `"password" \| "login_token"` | |
| `createdAt` / `rotatedAt` | `number` | |

Secrets werden **nie** in Tool-Responses, Logs oder `list_*`-Ergebnissen ausgegeben.

#### Secret-at-rest (Entscheidung)

**Empfehlung / v1-Standard:** dieselbe Envelope-Crypto wie Hosted ChatGPT-Profile:

- Pro Secret: zufällige DEK, Payload mit AES-256-GCM, DEK mit KEK gewrappt.
- KEK: 32 Byte, **nicht** in SQLite. Quelle (Priorität): Env `PFX_MCP_PROFILE_KEY` (Base64) → Datei `PFX_MCP_PROFILE_KEY_FILE` / Config `profileKeyFile` → Dev-only Fallback nur mit explizitem Local-Dev-Flag.
- Parität zu `CHATGPT_MCP_PROFILE_KEY` auf mcp.pfx.ch (`SECURITY.md` im Backend-Repo).
- SQLite speichert nur Ciphertext + `keyId`.
- Key-Rotation: neuer `keyId`, Re-wrap oder Re-encrypt im Admin-Job; alter KEK bis Migration behalten.

**Nicht** für v1: Vault/KMS-Pflicht, DPAPI-only (Windows-only würde Linux/macOS-Selfhost brechen), Klartext in `pfx-mcp.json`.

Später optional: OS-Keychain oder externer KMS hinter demselben `keyId`-Interface.

### 3.4 `McpSession` (Multi-User Self-host)

| Feld | Typ | Beschreibung |
| --- | --- | --- |
| `sessionId` | `string` | Aus MCP-Session / Auth-Subject |
| `ownerId` | `string` | User oder Service-Account |
| `activeProfileId` | `string \| null` | Aktiver Mandant für Default-`px_*` |
| `updatedAt` | `number` | |

`activeProfileId` ist **nicht** global pro Serverprozess, sondern pro Session/User.

### 3.5 `LoginCache` (ephemeral)

| Feld | Typ | Beschreibung |
| --- | --- | --- |
| `profileId` | `string` | |
| `token` | in-memory / short TTL store | Proffix-Login-Token |
| `expiresAt` | `number` | |
| `lastError` | `string \| null` | Ohne Secret-Inhalt |

Policy-Vorschlag: TTL ≤ Proffix-Token-Leben; max. N gleichzeitige Logins (LRU); Idle-Evict.

---

## 4. MCP-Tool-Contract

Konventionen:

- Keine Secrets in Argumenten oder Responses.
- Create/Rotate von Credentials: Secure Connect Page **oder** Admin-API (nicht Chat).
- Write-Tools (`px_create_*`, `px_update_*`, `px_delete_*`, `px_book_*`, …) bei `readOnly=true` → Fehler `profile_read_only`.
- Vor destruktiven Writes: Agent bestätigt mit User (wie Hosted-Policy).

### 4.1 Bestehende Tools (Hosted-Parität)

#### `list_connection_profiles`

```json
{ "arguments": {} }
```

Response (keine Secrets):

```json
{
  "profiles": [
    {
      "id": "prf_…",
      "name": "Meier AG",
      "group": "Treuhand-Nord",
      "tags": ["jahresabschluss"],
      "url": "https://px.example",
      "port": "11011",
      "database": "MEIER",
      "username": "REST",
      "readOnly": true,
      "disabled": false,
      "active": false,
      "externalKey": "K-1042",
      "lastUsedAt": 1794042729
    }
  ],
  "activeProfileId": "prf_…",
  "total": 128,
  "truncated": true,
  "hint": "Use search_connection_profiles for large directories."
}
```

**Self-hosted-Regel bei großen Katalogen:** Wenn `total > 25`, liefert `list_connection_profiles` nur die **aktiven + zuletzt genutzten** (Default limit 25) und setzt `truncated: true`. Volle Suche über `search_connection_profiles`.

#### `get_active_profile`

```json
{ "arguments": {} }
```

→ aktives Profil (Metadaten) oder `{ "activeProfileId": null }`.

#### `set_active_profile`

```json
{ "arguments": { "id": "prf_…" } }
```

Setzt Session-`activeProfileId`. Disabled-Profile → `profile_disabled`.

#### `create_connection_profile`

```json
{ "arguments": {} }
```

Öffnet Secure Connect / Admin-Flow. **Keine** API-Keys/Passwörter als Args.  
Selfhost Go: bei `profilesConnectCreate` → `{ status: "connect_required", url: "/connect?t=…" }` (One-Time-Token); sonst Admin-UI-Hinweis. Optional `adminApiKey` für Catalog-Writes.  
Optional (Admin-only, nicht Chat): strukturierter Create über Admin-API — siehe §5.

#### `update_connection_profile`

```json
{
  "arguments": {
    "id": "prf_…",
    "name": "Meier AG",
    "group": "Treuhand-Nord",
    "tags": ["jahresabschluss"],
    "url": "https://px.example",
    "port": "11011",
    "database": "MEIER",
    "username": "REST",
    "readOnly": true
  }
}
```

Keine Secret-Felder. Credential-Rotation nur über Connect-Page / Admin-API.

#### `delete_connection_profile`

```json
{ "arguments": { "id": "prf_…" } }
```

Hard-delete inkl. Secret (wenn nicht geteiltes Template-Secret). Alternativ Soft-delete via `disabled: true` in Update.

#### `call_on_profile`

```json
{
  "arguments": {
    "profileId": "prf_…",
    "tool": "px_search_addresses",
    "arguments": { "ort": "Zürich", "limit": 5 }
  }
}
```

Führt ein `px_*` gegen ein bestimmtes Profil aus (Write möglich). Bestätigungspflicht bei Changes.

#### `read_from_profile`

Wie `call_on_profile`, aber nur read-only `px_*`. Write/delete/`px_generate_report` → abgelehnt.

#### `compare_profiles`

```json
{
  "arguments": {
    "profileIds": ["prf_a", "prf_b"],
    "tool": "px_get_liquidity_balances",
    "arguments": {}
  }
}
```

Nur Read-Tools; Side-by-side. Bei >10 Profile: Fehler `too_many_profiles` (Default-Cap 10).

### 4.2 Neue Tools (Self-hosted / Treuhand-Skala)

#### `search_connection_profiles` (P0)

```json
{
  "arguments": {
    "query": "meier",
    "group": "Treuhand-Nord",
    "tag": "jahresabschluss",
    "database": "MEI",
    "externalKey": "K-1042",
    "includeDisabled": false,
    "limit": 20,
    "offset": 0
  }
}
```

| Arg | Pflicht | Default | Beschreibung |
| --- | --- | --- | --- |
| `query` | nein | — | Case-insensitive über `name`, `database`, `group`, `externalKey` |
| `group` | nein | — | Exakter oder Prefix-Match (implementierungsdefiniert, dokumentieren) |
| `tag` | nein | — | Enthält Tag |
| `database` | nein | — | Exact oder Prefix |
| `externalKey` | nein | — | Exact |
| `includeDisabled` | nein | `false` | |
| `limit` | nein | `20` | Max 50 |
| `offset` | nein | `0` | |

Response:

```json
{
  "profiles": [ /* gleiche Public-Shape wie list */ ],
  "total": 3,
  "limit": 20,
  "offset": 0,
  "activeProfileId": "prf_…"
}
```

**Agent-Guidance (Tool-Description):** Bei unklarem Mandanten zuerst suchen, dann `set_active_profile` — nie raten.

#### `import_connection_profiles` — **nicht** im MCP-Tool-Surface

Bulk-Upsert läuft **nur** über Admin-HTTP (`POST /admin/profiles/import`), nicht als LLM-Tool. Begründung: Treuhand-Import darf nicht versehentlich aus dem Chat getriggert werden.

```json
{
  "arguments": {
    "dryRun": true,
    "templateId": "tpl_…",
    "defaultReadOnly": true,
    "profiles": [
      {
        "externalKey": "K-1042",
        "name": "Meier AG",
        "group": "Treuhand-Nord",
        "database": "MEIER",
        "tags": ["jahresabschluss"]
      },
      {
        "externalKey": "K-1088",
        "name": "Muster GmbH",
        "group": "Treuhand-Nord",
        "database": "MUSTER",
        "url": "https://other-px.example",
        "port": "11011",
        "username": "REST2"
      }
    ]
  }
}
```

Regeln:

- Match/Upsert über `externalKey` (preferred) oder `(database, url, port)`.
- Keine Passwörter in `profiles[]`. Secrets kommen von `templateId` oder nachträglich Connect/Admin.
- `dryRun: true` → Diff ohne Schreiben.
- Max. Batch-Größe z.B. 500; darüber chunked Calls.
- Response: `{ created, updated, skipped, errors[] }` ohne Secrets.

#### `get_connection_profile` (P1)

```json
{ "arguments": { "id": "prf_…" } }
```

Einzelnes Profil inkl. `templateId`, ohne Secret.

#### Template-Tools (P1)

- `list_connection_templates`
- `create_connection_template` / `update_connection_template` / `delete_connection_template`  
  Create ohne Secret-Args → Admin/Connect-Flow.

### 4.3 Default-`px_*`-Routing

1. Tool-Call ohne `profileId` → Session-`activeProfileId`.
2. Fehlt Active → Fehler `no_active_profile` mit Hint: `search_connection_profiles` + `set_active_profile`.
3. `call_on_profile` / `read_from_profile` ignorieren Active und nutzen `profileId`.

---

## 5. Admin-API (neben MCP)

Für Treuhand-Betrieb (Import, Secret-Rotation, Audit) eine schmale HTTP-Admin-API **außerhalb** des LLM-Tool-Surface:

| Endpoint | Zweck |
| --- | --- |
| `POST /admin/profiles/import` | Gleicher Body wie `import_connection_profiles` |
| `POST /admin/templates` | Template + Secret setzen |
| `POST /admin/profiles/{id}/secret` | Secret rotieren |
| `GET /admin/profiles` | Volle Liste (Pagination), für UI |

Auth: separates Admin-Token / mTLS. Nicht der normale MCP-User-Key.

CSV-Import (UI oder CLI) mappt auf dieselbe Import-Struktur:

```csv
externalKey,name,group,database,tags
K-1042,Meier AG,Treuhand-Nord,MEIER,jahresabschluss
K-1088,Muster GmbH,Treuhand-Nord,MUSTER,
```

---

## 6. Sicherheit & Guardrails

| Thema | Regel |
| --- | --- |
| Secrets | At rest encrypted; nie in MCP-Responses/Logs |
| Tool-Args | Kein `password` / `apiKey` auf Profile-Tools |
| readOnly | Default für importierte Treuhand-Profile: `true` |
| Writes | Bestätigung; bei Active ≠ gemeint → Agent muss `get_active_profile` prüfen |
| Audit | Wer wann welches Profil aktiviert / Write ausgeführt hat |
| Isolation | Profile nur innerhalb des Tenant/Owner sichtbar |
| compare | Cap (10); nur Reads |
| Login-Cache | Kein Disk-Dump von Tokens; Prozessende = weg |

Fehlercodes (stabil für Agents):

| Code | Bedeutung |
| --- | --- |
| `no_active_profile` | Kein Mandant gewählt |
| `profile_not_found` | Unbekannte ID |
| `profile_disabled` | Deaktiviert |
| `profile_read_only` | Write auf readOnly-Profil |
| `secret_missing` | Kein Secret / Template-Secret |
| `proffix_auth_failed` | Login fehlgeschlagen |
| `too_many_profiles` | compare/import-Limit |
| `truncated_list` | list war gekürzt — search nutzen |

---

## 7. Leistungsbudget (100+ Mandanten)

| Operation | Ziel |
| --- | --- |
| `search_connection_profiles` | &lt; 50 ms lokal (Index auf name/database/group/externalKey) |
| `set_active_profile` | &lt; 10 ms (kein Proffix-Roundtrip) |
| Erster `px_*` nach Activate | Login + Call; Cache-Hit danach |
| Gleichzeitige Logins | LRU-Cap (z.B. 16–32), nicht 100 warm halten |
| `tools/list` | **Nicht** 100× `px_*` duplizieren — Tools einmal, Routing über Active/ProfileId |

---

## 8. Kompatibilität Bridge / Hosted

| Pfad | Verhalten |
| --- | --- |
| Hosted OAuth (`/api/chatgpt/mcp`) | Profile-Store serverseitig (Ist-Zustand) |
| Bridge → Hosted `/api/server` + `X-Proffix-*` | Weiterhin Single-Shot-Credentials (Ist) |
| Bridge → Self-hosted Go (`http://127.0.0.1:9080/api/server`, optional `PFX_LICENSE`) | Heute: eine `PROFFIX_*`-Verbindung. Ziel: Profile-Store im Go-Prozess, Bridge ohne Mandanten-Liste |
| Skills / Agents | Gleiche Tool-Namen → ein Skill für Hosted und Self-hosted |

Empfehlung Self-hosted Deploy (nach Profile-Store):

```bash
# Bridge → lokaler/on-prem Go MCP
node mcp-http-bridge.js http://127.0.0.1:9080/api/server
# optional: PFX_LICENSE=… wenn der Go-Prozess keine Lizenzdatei hat
# Keine PROFFIX_* nötig, sobald Profile-Store aktiv ist
# Gruppen-Scope (viele Profile auf dem Server, Sicht pro MCP-Verbindung):
#   PFX_PROFILE_GROUPS=Nord,Sued
#   PFX_PROFILE_GROUPS_EXCLUDE=Demo,Test
# → Header X-Pfx-Profile-Groups / X-Pfx-Profile-Groups-Exclude
# Tools list/search akzeptieren zusätzlich groups / excludeGroups.
```

---

## 9. Migrationspfad

1. **MVP:** Profile-Tabelle + Secret-Store + Paritäts-Tools + `search_connection_profiles` + Session-Active.
2. **Treuhand:** Templates + `import_connection_profiles` + Admin CSV + Default `readOnly`.
3. **Hartung:** Login-Cache LRU, Audit-Log, compare-Cap, truncated list.
4. **Optional:** UI für Profilverwaltung; Hosted und Self-hosted teilen Tool-Descriptions aus einem Schema-Paket.

---

## 10. Beispiel-Agent-Flow (Treuhand)

```text
User: „Offene Debitoren Meier AG“
Agent: search_connection_profiles({ query: "Meier" })
     → prf_… Meier AG
Agent: set_active_profile({ id: "prf_…" })  // oder read_from_profile
Agent: get_active_profile()                 // Guard vor Write-Kontext
Agent: px_get_debtor_invoices({ … })
```

Falsch: 128 Profile listen und raten.  
Falsch: Write ohne Active-Check auf Demo/DEMODB.

---

## 11. Entscheidungen (locked)

| Thema | Entscheidung |
| --- | --- |
| Import | Nur Admin-HTTP (+ CSV), **kein** MCP-Chat-Tool |
| Delete | Soft default (`disabled`); Hard-Delete nur Admin |
| Template bei Treuhand-Import | Empfohlen, nicht erzwungen |
| compare max | 10 |
| list truncate ab | 25 |
| Persistenz | SQLite (Single-Node Selfhost) |
| Secret-at-rest | AES-256-GCM Envelope + KEK aus Env/Datei (`PFX_MCP_PROFILE_KEY`), Parität Hosted |
| Backend-Repo | [gitlab.com/pitw/mcp-proffix](https://gitlab.com/pitw/mcp-proffix) (`go/`) |

---

## Referenzen

- Öffentliche Bridge: [`mcp-http-bridge.js`](../mcp-http-bridge.js) (eine `PROFFIX_*`-Verbindung)
- Self-hosted Go: `pitw/mcp-proffix` → `go/` (heute: Credentials pro Request via `X-Proffix-*`)
- Hosted Profile-Crypto: `CHATGPT_MCP_PROFILE_KEY`, Tabelle `connection_profiles` (Migration `002_oauth_profiles.sql`)
- Hosted Profile-Tools: `list_connection_profiles`, `set_active_profile`, `call_on_profile`, …
- Client-Setup: [mcp.pfx.ch/ai-clients.html](https://mcp.pfx.ch/ai-clients.html)
