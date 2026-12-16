import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createOriginGuard } from './security.js';

const SERVER_ENTRY = fileURLToPath(new URL('./index.js', import.meta.url));

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function mockReq(method, origin) {
  return {
    method,
    get(header) {
      return header.toLowerCase() === 'origin' ? origin : undefined;
    },
  };
}

async function startServer(t, extraEnv = {}) {
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      PORT: '0',
      CLIENT_ORIGINS: '',
      API_AUTH_TOKEN: '',
      TELEMETRY_HISTORY_FILE: '',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(() => {
    if (!child.killed) child.kill('SIGTERM');
  });

  const baseUrl = await new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`Server did not start in time. stdout=${stdout} stderr=${stderr}`));
    }, 10_000);

    child.stdout.on('data', chunk => {
      stdout += chunk.toString();
      const match = /http:\/\/localhost:(\d+)/.exec(stdout);
      if (match) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${match[1]}`);
      }
    });
    child.stderr.on('data', chunk => {
      stderr += chunk.toString();
    });
    child.on('exit', code => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}. stderr=${stderr}`));
    });
  });

  return baseUrl;
}

test('createOriginGuard enforces permittedOrigins on mutating methods only', () => {
  const guard = createOriginGuard(['https://allowed.example']);

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    let calledNext = false;
    const res = mockRes();
    guard(mockReq(method, 'https://untrusted.example'), res, () => { calledNext = true; });
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { error: 'Origin not allowed' });
  }

  // Null origin is also rejected when CLIENT_ORIGINS is configured
  {
    let calledNext = false;
    const res = mockRes();
    guard(mockReq('POST', 'null'), res, () => { calledNext = true; });
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
  }

  // Safe / preflight methods pass through
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    let calledNext = false;
    guard(mockReq(method, 'https://untrusted.example'), mockRes(), () => { calledNext = true; });
    assert.equal(calledNext, true);
  }

  // Allowed origin passes through
  {
    let calledNext = false;
    guard(mockReq('POST', 'https://allowed.example'), mockRes(), () => { calledNext = true; });
    assert.equal(calledNext, true);
  }

  // Non-browser request without Origin header passes through
  {
    let calledNext = false;
    guard(mockReq('POST', undefined), mockRes(), () => { calledNext = true; });
    assert.equal(calledNext, true);
  }

  // Unconfigured permittedOrigins allows any origin
  {
    const openGuard = createOriginGuard([]);
    let calledNext = false;
    openGuard(mockReq('POST', 'https://untrusted.example'), mockRes(), () => { calledNext = true; });
    assert.equal(calledNext, true);
  }
});

test('POST /api/trigger-anomaly blocks cross-site simple POSTs and enforces origin & JSON body when CLIENT_ORIGINS is set', async t => {
  const baseUrl = await startServer(t, { CLIENT_ORIGINS: 'https://allowed.example' });

  // 1. Cross-site simple POST with text/plain and query param must be rejected (403)
  const crossSiteSimple = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Content-Type': 'text/plain',
    },
    body: '',
  });
  assert.equal(crossSiteSimple.status, 403);
  assert.deepEqual(await crossSiteSimple.json(), { error: 'Origin not allowed' });

  // 2. Cross-site JSON POST on mutating endpoints must also be rejected (403)
  for (const [path, payload] of [
    ['/api/trigger-anomaly', { machine: 'Motor MK7' }],
    ['/api/machine', { machineId: 'Pump PX1' }],
    ['/api/mode', { live: true, machineId: 'Motor MK7' }],
  ]) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        Origin: 'https://untrusted.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(res.status, 403, `Expected 403 for ${path}`);
    assert.deepEqual(await res.json(), { error: 'Origin not allowed' });
  }

  // 3. Allowed origin with text/plain or form-urlencoded must be rejected (415)
  const textPlain = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: {
      Origin: 'https://allowed.example',
      'Content-Type': 'text/plain',
    },
    body: '{"machine":"Motor MK7"}',
  });
  assert.equal(textPlain.status, 415);

  const formEncoded = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: {
      Origin: 'https://allowed.example',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'machine=Motor+MK7',
  });
  assert.equal(formEncoded.status, 415);

  // 4. Allowed origin with JSON content-type but missing req.body.machine must be rejected (400)
  // even when ?machine=Motor%20MK7 is supplied in query string
  const missingBodyMachine = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: {
      Origin: 'https://allowed.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });
  assert.equal(missingBodyMachine.status, 400);

  // 5. Verify none of the rejected requests injected an anomaly into Motor MK7 history
  const historyRes = await fetch(`${baseUrl}/api/history?machine=Motor%20MK7`);
  assert.equal(historyRes.status, 200);
  const history = await historyRes.json();
  assert.equal(history.some(sample => sample.anomaly), false);

  // 6. Valid JSON request from allowed origin succeeds (200)
  const validAllowedOrigin = await fetch(`${baseUrl}/api/trigger-anomaly`, {
    method: 'POST',
    headers: {
      Origin: 'https://allowed.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ machine: 'Motor MK7' }),
  });
  assert.equal(validAllowedOrigin.status, 200);
  assert.deepEqual(await validAllowedOrigin.json(), {
    ok: true,
    message: 'Anomaly triggered for Motor MK7',
  });

  // 7. Valid JSON request without Origin header (non-browser script / curl) succeeds (200)
  const validNoOrigin = await fetch(`${baseUrl}/api/trigger-anomaly`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ machine: 'Pump PX1' }),
  });
  assert.equal(validNoOrigin.status, 200);
  assert.deepEqual(await validNoOrigin.json(), {
    ok: true,
    message: 'Anomaly triggered for Pump PX1',
  });
});

test('POST /api/trigger-anomaly requires JSON content-type and body.machine even when CLIENT_ORIGINS is unset', async t => {
  const baseUrl = await startServer(t);

  const textPlain = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '',
  });
  assert.equal(textPlain.status, 415);

  const formEncoded = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'machine=Motor+MK7',
  });
  assert.equal(formEncoded.status, 415);

  const missingMachine = await fetch(`${baseUrl}/api/trigger-anomaly?machine=Motor%20MK7`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(missingMachine.status, 400);

  const valid = await fetch(`${baseUrl}/api/trigger-anomaly`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ machine: 'Compressor CX2' }),
  });
  assert.equal(valid.status, 200);
  assert.deepEqual(await valid.json(), {
    ok: true,
    message: 'Anomaly triggered for Compressor CX2',
  });
});
