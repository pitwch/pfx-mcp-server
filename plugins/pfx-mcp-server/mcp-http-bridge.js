#!/usr/bin/env node

/**
 * MCP HTTP Bridge
 *
 * Bridges Claude Desktop / other stdio MCP clients to an HTTP MCP server.
 *
 * Usage:
 *   node mcp-http-bridge.js <server-url>
 *
 * Environment:
 *   HTTP_AUTHORIZATION  - API key (e.g. "Bearer pfx_...")
 *   PROFFIX_USERNAME    - Proffix username
 *   PROFFIX_PASSWORD    - Proffix password or login token
 *   PROFFIX_URL         - Proffix server URL
 *   PROFFIX_PORT        - Proffix REST port
 *   PROFFIX_DATABASE    - Proffix database name
 *   RESPONSE_FORMAT     - Default format: json | toon (optional)
 *   PFX_MCP_LOG_FILE    - Optional path for file logging (stderr always on)
 *   MCP_SERVER_URL      - Default server when no argv URL is given
 *   PFX_LICENSE         - Optional selfhost license token (pfx1.… → X-Pfx-License)
 *   PFX_PROFILE_GROUPS  - Optional include groups (comma) → X-Pfx-Profile-Groups
 *   PFX_PROFILE_GROUPS_EXCLUDE - Optional exclude groups → X-Pfx-Profile-Groups-Exclude
 *
 * Cloud default: https://mcp.pfx.ch/api/server
 * Selfhost example: http://127.0.0.1:9080/api/server (+ PFX_LICENSE if needed)
 *
 * Per-call format can still override RESPONSE_FORMAT via tool args/params.
 */

const readline = require('readline');
const fs = require('fs');
const path = require('path');

/** Where the user reads what happens next. No amounts in this repository. */
const QUOTA_SITE_URL = 'https://mcp.pfx.ch';

/**
 * Shown when the hosted quota for this API key is used up.
 * Names the quota and links to the site. No amounts.
 */
const QUOTA_MESSAGE =
  'The quota for this pfx API key is used up. See ' + QUOTA_SITE_URL + '. ' +
  'Das Kontingent für diesen pfx-API-Key ist aufgebraucht. Angaben: ' + QUOTA_SITE_URL + '.';

const QUOTA_TEXT = /\b(quota|kontingent|freikontingent)\b|payment required/i;
const RATE_LIMIT_TEXT = /rate limit/i;

function isQuotaSignal(status, message, data) {
  if (status === 402) return true;
  if (data && typeof data === 'object') {
    if (data.quotaExceeded === true || data.quota_exceeded === true) return true;
    const reason = String(data.reason || data.code || '').toLowerCase();
    if (reason === 'quota_exceeded' || reason === 'quota' || reason === 'payment_required') {
      return true;
    }
  }
  const text = String(message || '');
  if (RATE_LIMIT_TEXT.test(text) && !QUOTA_TEXT.test(text)) return false;
  return QUOTA_TEXT.test(text);
}

function quotaError(status, serverMessage) {
  const data = {
    reason: 'quota_exceeded',
    url: QUOTA_SITE_URL,
    serverStatus: status
  };
  if (serverMessage) data.serverMessage = String(serverMessage).slice(0, 300);
  return { code: -32004, message: QUOTA_MESSAGE, data };
}

/**
 * Turn a non-2xx upstream body into a JSON-RPC error the assistant can read.
 * A short rate limit stays a rate limit. A quota/402 becomes the quota message.
 */
function explainUpstreamFailure(status, bodyText) {
  const raw = String(bodyText || '');
  let parsed = null;
  if (raw.trim().startsWith('{')) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }

  const rpcError = parsed && parsed.error && typeof parsed.error === 'object' ? parsed.error : null;
  const rpcMessage = rpcError && typeof rpcError.message === 'string' ? rpcError.message : '';
  const rpcData = rpcError ? rpcError.data : undefined;
  const candidate = rpcMessage || (parsed ? '' : raw.slice(0, 500));

  if (isQuotaSignal(status, candidate, rpcData)) {
    return quotaError(status, rpcMessage || candidate);
  }

  if (rpcMessage) {
    const error = {
      code: typeof rpcError.code === 'number' ? rpcError.code : -32603,
      message: rpcMessage
    };
    if (rpcData !== undefined) error.data = rpcData;
    return error;
  }

  if (status === 429) {
    return {
      code: -32003,
      message: 'Too many requests in a short time. Wait a moment and try again.'
    };
  }

  const snippet = raw.replace(/\s+/g, ' ').trim().slice(0, 300);
  return {
    code: -32603,
    message: snippet
      ? `The pfx MCP server returned HTTP ${status}: ${snippet}`
      : `The pfx MCP server returned HTTP ${status}.`
  };
}

function clarifyRpcError(error) {
  if (!error || typeof error !== 'object') return error;
  const message = typeof error.message === 'string' ? error.message : '';
  if (!isQuotaSignal(200, message, error.data)) return error;
  return quotaError(200, message);
}

function clarifyResponse(response) {
  if (!response || typeof response !== 'object') return response;

  if (response.error) {
    response.error = clarifyRpcError(response.error);
    return response;
  }

  const result = response.result;
  if (!result || result.isError !== true || !Array.isArray(result.content)) {
    return response;
  }

  const joined = result.content.map((part) => (part && part.text) || '').join('\n');
  if (isQuotaSignal(200, joined, result._meta)) {
    result.content = [{ type: 'text', text: QUOTA_MESSAGE }];
  }
  return response;
}

module.exports = {
  QUOTA_SITE_URL,
  QUOTA_MESSAGE,
  explainUpstreamFailure,
  clarifyRpcError,
  clarifyResponse,
  isQuotaSignal
};

function main() {
  const config = {
    serverUrl: process.argv[2] || process.env.MCP_SERVER_URL || 'https://mcp.pfx.ch/api/server',
    authorization: process.env.HTTP_AUTHORIZATION || '',
    username: process.env.PROFFIX_USERNAME || '',
    password: process.env.PROFFIX_PASSWORD || '',
    url: process.env.PROFFIX_URL || '',
    port: process.env.PROFFIX_PORT || '',
    database: process.env.PROFFIX_DATABASE || '',
    responseFormat: process.env.RESPONSE_FORMAT || '',
    license: process.env.PFX_LICENSE || process.env.HTTP_X_PFX_LICENSE || '',
    profileGroups: process.env.PFX_PROFILE_GROUPS || '',
    profileGroupsExclude: process.env.PFX_PROFILE_GROUPS_EXCLUDE || '',
    logFile: process.env.PFX_MCP_LOG_FILE || '',
    timeoutMs: 60_000
  };

  const logStream = config.logFile
    ? fs.createWriteStream(path.resolve(config.logFile), { flags: 'a' })
    : null;

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  function log(message, level = 'info') {
    const line = `${new Date().toISOString()} [MCP Bridge] [${level}] ${message}`;
    console.error(line);
    if (logStream) logStream.write(line + '\n');
  }

  function closeLog() {
    if (logStream) logStream.end();
  }

  function sendResponse(response) {
    try {
      process.stdout.write(JSON.stringify(response) + '\n');
    } catch (err) {
      log(`Error sending response: ${err.message}`, 'error');
    }
  }

  function buildHeaders(body) {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    };

    const optional = {
      Authorization: config.authorization,
      'X-Proffix-Username': config.username,
      'X-Proffix-Password': config.password,
      'X-Proffix-Url': config.url,
      'X-Proffix-Port': config.port,
      'X-Proffix-Database': config.database,
      'X-Response-Format': config.responseFormat,
      'X-Pfx-License': config.license,
      'X-Pfx-Profile-Groups': config.profileGroups,
      'X-Pfx-Profile-Groups-Exclude': config.profileGroupsExclude
    };

    for (const [key, value] of Object.entries(optional)) {
      if (value) headers[key] = value;
    }

    return headers;
  }

  function rpcError(id, explained) {
    const error = { code: explained.code, message: explained.message };
    if (explained.data !== undefined) error.data = explained.data;
    return { jsonrpc: '2.0', id, error };
  }

  async function makeRequest(jsonRpcRequest) {
    const body = JSON.stringify(jsonRpcRequest);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);

    try {
      const res = await fetch(config.serverUrl, {
        method: 'POST',
        headers: buildHeaders(body),
        body,
        signal: controller.signal
      });

      const text = await res.text();

      if (!res.ok) {
        return rpcError(jsonRpcRequest.id, explainUpstreamFailure(res.status, text));
      }

      let response;
      try {
        response = JSON.parse(text);
      } catch {
        throw new Error(`Invalid JSON response: ${text.substring(0, 200)}`);
      }

      if (!response.jsonrpc) {
        response.jsonrpc = '2.0';
      }

      if (response.error && (response.id === undefined || response.id === null)) {
        throw new Error(response.error.message || JSON.stringify(response.error));
      }

      return clarifyResponse(response);
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('Request timeout after 60 seconds');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * MCP protocolVersion values are ISO dates (e.g. 2024-11-05).
   * Lexicographic string compare is correct for that format.
   */
  function normalizeInitializeResponse(request, response) {
    if (request.method !== 'initialize' || !response.result?.protocolVersion) {
      return response;
    }

    const clientVersion = request.params?.protocolVersion;
    const serverVersion = response.result.protocolVersion;

    if (clientVersion && clientVersion > serverVersion) {
      response.result.protocolVersion = clientVersion;
      const caps = response.result.capabilities;
      if (caps) {
        if (caps.prompts === true) caps.prompts = {};
        if (caps.tools === true) caps.tools = {};
      }
    }

    return response;
  }

  rl.on('line', async (line) => {
    if (!line.trim()) return;

    let request;
    try {
      request = JSON.parse(line);
    } catch (err) {
      log(`Failed to parse request: ${err.message}`);
      sendResponse({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' }
      });
      return;
    }

    const isNotification = request.id === undefined || request.id === null;

    if (isNotification && request.method === 'notifications/initialized') {
      return;
    }

    if (isNotification) {
      try {
        await makeRequest(request);
      } catch (err) {
        log(`Notification error: ${err.message}`, 'error');
      }
      return;
    }

    try {
      let response = await makeRequest(request);
      if (response.id === undefined || response.id === null) {
        response.id = request.id;
      }
      response = normalizeInitializeResponse(request, response);
      sendResponse(response);
    } catch (err) {
      log(`Request error for ${request.method}: ${err.message}`, 'error');
      sendResponse({
        jsonrpc: '2.0',
        id: request.id,
        error: { code: -32603, message: `Bridge error: ${err.message}` }
      });
    }
  });

  function shutdown(code = 0) {
    closeLog();
    process.exit(code);
  }

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
  process.stdin.on('end', () => shutdown(0));

  process.on('uncaughtException', (err) => {
    log(`Uncaught exception: ${err.message}`, 'error');
    log(err.stack, 'error');
    shutdown(1);
  });

  process.on('unhandledRejection', (reason) => {
    log(`Unhandled rejection: ${reason}`, 'error');
    shutdown(1);
  });

  log('MCP HTTP Bridge started');
  log(`Server: ${config.serverUrl}`);
  if (config.logFile) log(`Log file: ${path.resolve(config.logFile)}`);

  process.stdin.resume();
}

if (require.main === module) {
  main();
}
