import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = fs.readFileSync('server/ai-study.mjs', 'utf8');
const start = source.indexOf('async function callNvidia(');
const end = source.indexOf('\nasync function enforceRateLimit(uid)', start);
assert.ok(start >= 0 && end > start, 'The NVIDIA request function must exist.');
const functionSource = `${source.slice(start, end)}\nglobalThis.callNvidiaForTest = callNvidia;`;

const requests = [];
let pollIndex = 0;
const fakeFetch = async (url, options = {}) => {
  requests.push({ url: String(url), options });
  if (String(url).endsWith('/chat/completions')) {
    return {
      status: 202,
      ok: false,
      headers: { get: name => String(name).toLowerCase() === 'nvcf-reqid' ? 'test-request-123' : null },
      // NVIDIA documents an empty JSON body for 202; requestId is supplied
      // in the NVCF-REQID response header.
      json: async () => ({})
    };
  }
  pollIndex += 1;
  if (pollIndex === 1) {
    return { status: 202, ok: false, headers: { get: () => null }, json: async () => ({}) };
  }
  return {
    status: 200,
    ok: true,
    headers: { get: () => null },
    json: async () => ({ choices: [{ message: { content: 'Δοκιμαστική απάντηση' }, finish_reason: 'stop' }] })
  };
};

const context = {
  process: { env: { NVIDIA_API_KEY: 'test-key', NVIDIA_MODEL: 'nvidia/test-model' } },
  REQUEST_TIMEOUT_MS: 25_000,
  NVIDIA_CHAT_URL: 'https://integrate.api.nvidia.com/v1/chat/completions',
  fetch: fakeFetch,
  AbortController,
  DOMException,
  Date,
  encodeURIComponent,
  console: { error() {} },
  setTimeout(callback, delay) {
    // Resolve short poll delays immediately; leave the overall timeout dormant.
    if (delay <= 800) queueMicrotask(callback);
    return { delay };
  },
  clearTimeout() {},
  cleanText(value, maxLength) { return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength); },
  configuredModel() { return 'nvidia/test-model'; },
  httpError(statusCode, message) { const error = new Error(message); error.statusCode = statusCode; return error; }
};
vm.runInNewContext(functionSource, context, { filename: 'ai-study-callNvidia-test.js' });

const result = await context.callNvidiaForTest([{ role: 'user', content: 'Γεια' }], 300);
assert.equal(result, 'Δοκιμαστική απάντηση');
assert.equal(requests.length, 3, 'A 202 response must be polled until the completion payload arrives.');
assert.ok(requests[1].url.includes('/v1/status/test-request-123'), 'The NVCF-REQID header must be used for polling.');
assert.equal(requests[1].options.method, 'GET');
const postBody = JSON.parse(requests[0].options.body);
assert.deepEqual(postBody.chat_template_kwargs, { enable_thinking: false });
console.log('NVIDIA async-result checks passed: HTTP 202 status polling returns the final chat answer.');
