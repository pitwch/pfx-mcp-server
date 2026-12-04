const test = require('node:test');
const assert = require('node:assert/strict');
const {
  QUOTA_MESSAGE,
  QUOTA_SITE_URL,
  explainUpstreamFailure,
  clarifyResponse
} = require('../mcp-http-bridge');

const PRICE_WORDS = /preis|price|pricing|paid|kosten|CHF|EUR|USD|free quota|preise\.html/i;

function assertQuota(error) {
  assert.equal(error.code, -32004);
  assert.equal(error.message, QUOTA_MESSAGE);
  assert.match(error.message, /quota/i);
  assert.match(error.message, /Kontingent/);
  assert.match(error.message, /https:\/\/mcp\.pfx\.ch/);
  assert.equal(error.data.reason, 'quota_exceeded');
  assert.equal(error.data.url, QUOTA_SITE_URL);
  assert.equal(error.data.url, 'https://mcp.pfx.ch');
  assert.doesNotMatch(error.message, PRICE_WORDS);
  assert.equal(JSON.stringify(error).includes('preise.html'), false);
}

test('HTTP 402 becomes a quota message without prices', () => {
  const error = explainUpstreamFailure(402, '');
  assertQuota(error);
  assert.equal(error.data.serverStatus, 402);
});

test('JSON-RPC quota text on HTTP 403 is rewritten', () => {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 7,
    error: { code: -32099, message: 'Free quota exceeded for this API key' }
  });
  const error = explainUpstreamFailure(403, body);
  assertQuota(error);
  assert.match(error.data.serverMessage, /Free quota exceeded/);
});

test('German Kontingent wording is rewritten', () => {
  const error = explainUpstreamFailure(429, 'Freikontingent aufgebraucht');
  assertQuota(error);
});

test('short rate limit is not rewritten as a quota error', () => {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    error: { code: -32003, message: 'Rate limit exceeded — try again later' }
  });
  const error = explainUpstreamFailure(429, body);
  assert.equal(error.code, -32003);
  assert.equal(error.message, 'Rate limit exceeded — try again later');
  assert.doesNotMatch(error.message, /Kontingent/);
  assert.doesNotMatch(error.message, PRICE_WORDS);
});

test('empty HTTP 429 asks the user to wait', () => {
  const error = explainUpstreamFailure(429, '');
  assert.match(error.message, /Wait a moment/);
  assert.doesNotMatch(error.message, /Kontingent/);
  assert.doesNotMatch(error.message, PRICE_WORDS);
});

test('other HTTP errors keep a short server snippet', () => {
  const error = explainUpstreamFailure(500, '<html>Bad gateway from the edge</html>');
  assert.equal(error.code, -32603);
  assert.match(error.message, /HTTP 500/);
  assert.match(error.message, /Bad gateway/);
});

test('a successful tool result that mentions quota is left unchanged', () => {
  const response = {
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text: 'Artikel Kontingent: 4' }] }
  };
  const out = clarifyResponse(response);
  assert.equal(out.result.content[0].text, 'Artikel Kontingent: 4');
});

test('an isError tool result for quota is replaced', () => {
  const response = {
    jsonrpc: '2.0',
    id: 1,
    result: {
      isError: true,
      content: [{ type: 'text', text: 'quota exceeded' }]
    }
  };
  const out = clarifyResponse(response);
  assert.equal(out.result.content[0].text, QUOTA_MESSAGE);
});

test('JSON-RPC error on HTTP 200 is clarified', () => {
  const response = {
    jsonrpc: '2.0',
    id: 3,
    error: { code: -32000, message: 'payment required' }
  };
  const out = clarifyResponse(response);
  assertQuota(out.error);
});
