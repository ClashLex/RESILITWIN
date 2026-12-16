import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import WebSocket from 'ws';
import {
  createConnectionTracker,
  createMessageRateLimiter,
  heartbeatSweep,
  parsePositiveInt,
  safeBroadcast,
} from './ws-limits.js';

const SERVER_ENTRY = fileURLToPath(new URL('./index.js', import.meta.url));

function startServer(envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER_ENTRY], {
      env: {
        ...process.env,
        PORT: '0',
        API_AUTH_TOKEN: '',
        DEVICE_WS_TOKEN: '',
        TELEMETRY_HISTORY_FILE: '',
        ...envOverrides,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Server failed to start within timeout. stderr: ${stderr}`));
    }, 5000);

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      const match = /http:\/\/localhost:(\d+)/.exec(text);
      if (match) {
        clearTimeout(timer);
        resolve({
          port: Number(match[1]),
          stop: () => new Promise((done) => {
            if (child.exitCode !== null || child.killed) return done();
            child.once('exit', () => done());
            child.kill('SIGTERM');
          }),
        });
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}. stderr: ${stderr}`));
    });
  });
}

function openClient(url) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    ws.once('open', () => finish({ opened: true, ws, statusCode: 101 }));
    ws.once('unexpected-response', (_req, res) => {
      res.resume();
      finish({ opened: false, ws: null, statusCode: res.statusCode });
    });
    ws.once('error', () => finish({ opened: false, ws: null, statusCode: null }));
    ws.once('close', (code) => finish({ opened: false, ws: null, closeCode: code }));
  });
}

async function closeAll(clients) {
  await Promise.all(clients.map((ws) => new Promise((resolve) => {
    if (!ws || ws.readyState === WebSocket.CLOSED) return resolve();
    ws.once('close', () => resolve());
    ws.close();
  })));
}

test('parsePositiveInt parses valid positive integers and falls back otherwise', () => {
  assert.equal(parsePositiveInt('42', 10), 42);
  assert.equal(parsePositiveInt('0', 10), 10);
  assert.equal(parsePositiveInt('-5', 10), 10);
  assert.equal(parsePositiveInt('abc', 10), 10);
  assert.equal(parsePositiveInt(undefined, 10), 10);
});

test('connection tracker enforces global and per-IP caps and releases idempotently', () => {
  const tracker = createConnectionTracker({ maxConnections: 3, maxConnectionsPerIp: 2 });
  const r1 = tracker.acquire('10.0.0.1');
  const r2 = tracker.acquire('10.0.0.1');
  assert.ok(r1);
  assert.ok(r2);
  assert.equal(tracker.acquire('10.0.0.1'), null, 'per-IP cap should block 3rd connection from same IP');

  const r3 = tracker.acquire('10.0.0.2');
  assert.ok(r3);
  assert.equal(tracker.acquire('10.0.0.3'), null, 'global cap should block 4th connection overall');

  r1();
  r1(); // idempotent second call must not undercount
  assert.equal(tracker.stats().total, 2);
  assert.equal(tracker.stats().perIp.get('10.0.0.1'), 1);

  r2();
  assert.equal(tracker.stats().perIp.has('10.0.0.1'), false, 'zero-count IP entries should be cleaned up');
  r3();
  assert.equal(tracker.stats().total, 0);
});

test('message rate limiter enforces sliding window limit and recovers after window', () => {
  let clock = 1000;
  const allow = createMessageRateLimiter({ maxMessages: 3, windowMs: 1000, now: () => clock });
  assert.equal(allow(), true);
  clock += 200;
  assert.equal(allow(), true);
  clock += 200;
  assert.equal(allow(), true);
  assert.equal(allow(), false, '4th message within window should be dropped');

  clock = 2000; // 1st message at 1000 has expired
  assert.equal(allow(), true);
  assert.equal(allow(), false);
});

test('safeBroadcast skips stalled clients exceeding bufferedAmount and delivers to healthy clients', () => {
  const sentTo = [];
  let terminated = false;
  const clients = [
    { readyState: 1, machine: 'Motor MK7', bufferedAmount: 0, send: (m) => sentTo.push(['healthy', m]) },
    { readyState: 1, machine: 'Motor MK7', bufferedAmount: 65537, send: (m) => sentTo.push(['stalled', m]) },
    { readyState: 1, machine: 'Pump PX1', bufferedAmount: 0, send: (m) => sentTo.push(['other-machine', m]) },
    { readyState: 3, machine: 'Motor MK7', bufferedAmount: 0, send: (m) => sentTo.push(['closed', m]) },
    {
      readyState: 1,
      machine: 'Motor MK7',
      bufferedAmount: 0,
      send: () => { throw new Error('broken pipe'); },
      terminate: () => { terminated = true; },
    },
  ];

  const result = safeBroadcast(clients, 'Motor MK7', '{"type":"sensor"}', 65536);
  assert.equal(result.sent, 1);
  assert.equal(result.skipped, 1);
  assert.deepEqual(sentTo, [['healthy', '{"type":"sensor"}']]);
  assert.equal(terminated, true);
});

test('heartbeatSweep pings live sockets and terminates unresponsive sockets', () => {
  const events = [];
  const responsive = {
    readyState: 1,
    isAlive: true,
    ping: () => {
      events.push('ping-responsive');
      responsive.isAlive = true; // simulated pong
    },
    terminate: () => events.push('terminate-responsive'),
  };
  const stalled = {
    readyState: 1,
    isAlive: true,
    ping: () => events.push('ping-stalled'),
    terminate: () => events.push('terminate-stalled'),
  };

  const first = heartbeatSweep([responsive, stalled]);
  assert.deepEqual(first, { pinged: 2, terminated: 0 });
  assert.equal(stalled.isAlive, false);

  const second = heartbeatSweep([responsive, stalled]);
  assert.deepEqual(second, { pinged: 1, terminated: 1 });
  assert.deepEqual(events, [
    'ping-responsive',
    'ping-stalled',
    'ping-responsive',
    'terminate-stalled',
  ]);
});

test('integration: caps 150 concurrent connections, releases slots on close, and delivers normal updates', async (t) => {
  const srv = await startServer();
  t.after(() => srv.stop());

  const url = `ws://127.0.0.1:${srv.port}/ws?machine=Motor%20MK7`;
  const results = await Promise.all(Array.from({ length: 150 }, () => openClient(url)));
  const openedSockets = results.filter((r) => r.opened && r.ws?.readyState === WebSocket.OPEN).map((r) => r.ws);
  const rejected429 = results.filter((r) => !r.opened && r.statusCode === 429).length;

  t.after(() => closeAll(openedSockets));

  assert.ok(openedSockets.length > 0 && openedSockets.length < 120, `expected bounded connections, got ${openedSockets.length}`);
  assert.equal(openedSockets.length, 20, 'default per-IP cap should allow 20 concurrent connections');
  assert.equal(rejected429, 130, 'excess connections should be rejected with HTTP 429');

  await closeAll(openedSockets);

  // Confirm per-IP slots were decremented and normal dashboard client receives history + live/sim updates
  const receivedTypes = new Set();
  const clientWs = new WebSocket(url);
  t.after(() => closeAll([clientWs]));

  const receivedAll = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for messages, saw: ${[...receivedTypes]}`)), 3000);
    clientWs.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      receivedTypes.add(msg.type);
      if (receivedTypes.has('history') && receivedTypes.has('sensor') && receivedTypes.has('status')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    clientWs.once('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });

  await new Promise((resolve, reject) => {
    clientWs.once('open', resolve);
    clientWs.once('unexpected-response', (_req, res) => {
      res.resume();
      reject(new Error(`Unexpected HTTP status ${res.statusCode}`));
    });
    clientWs.once('error', reject);
  });

  await receivedAll;
});

test('integration: enforces global MAX_WS_CONNECTIONS cap', async (t) => {
  const srv = await startServer({ MAX_WS_CONNECTIONS: '5', MAX_WS_CONNECTIONS_PER_IP: '20' });
  t.after(() => srv.stop());

  const url = `ws://127.0.0.1:${srv.port}/ws?machine=Motor%20MK7`;
  const results = await Promise.all(Array.from({ length: 12 }, () => openClient(url)));
  const openedSockets = results.filter((r) => r.opened && r.ws?.readyState === WebSocket.OPEN).map((r) => r.ws);
  t.after(() => closeAll(openedSockets));

  assert.equal(openedSockets.length, 5);
});

test('integration: throttles rapid inbound telemetry bursts across 20 receivers', async (t) => {
  const srv = await startServer({ MAX_WS_CONNECTIONS_PER_IP: '50' });
  t.after(() => srv.stop());

  const modeRes = await fetch(`http://127.0.0.1:${srv.port}/api/mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ live: true, machineId: 'Motor MK7' }),
  });
  assert.equal(modeRes.status, 200);

  const url = `ws://127.0.0.1:${srv.port}/ws?machine=Motor%20MK7`;
  const receiverResults = await Promise.all(Array.from({ length: 20 }, () => openClient(url)));
  const receivers = receiverResults.map((r) => r.ws);
  assert.equal(receiverResults.every((r) => r.opened), true);
  t.after(() => closeAll(receivers));

  const senderResult = await openClient(url);
  assert.equal(senderResult.opened, true);
  const sender = senderResult.ws;
  t.after(() => closeAll([sender]));

  let sensorBroadcastCount = 0;
  for (const ws of receivers) {
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'sensor') sensorBroadcastCount += 1;
    });
  }

  const payload = JSON.stringify({
    source: 'esp32',
    vibration: 2.4,
    temperature: 54.2,
    voltage: 230.1,
    current: 12.3,
    rul: 88,
  });
  for (let i = 0; i < 25; i++) sender.send(payload);

  await new Promise((resolve) => setTimeout(resolve, 400));

  assert.ok(sensorBroadcastCount > 0, 'legitimate telemetry frames should still be broadcast');
  assert.ok(sensorBroadcastCount < 400, `expected throttled broadcasts < 400, got ${sensorBroadcastCount}`);
  assert.ok(sensorBroadcastCount <= 200, `expected at most 10 frames * 20 receivers = 200, got ${sensorBroadcastCount}`);
});

test('integration: heartbeat terminates silent client while keeping responsive client open', async (t) => {
  const srv = await startServer({ WS_HEARTBEAT_INTERVAL_MS: '80' });
  t.after(() => srv.stop());

  const url = `ws://127.0.0.1:${srv.port}/ws?machine=Motor%20MK7`;
  const healthy = await openClient(url);
  assert.equal(healthy.opened, true);
  t.after(() => closeAll([healthy.ws]));

  // Open a raw TCP WebSocket handshake that never responds to ping control frames
  const silentClosed = await new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const socket = net.createConnection({ host: '127.0.0.1', port: srv.port }, () => {
      socket.resume();
      socket.write(
        `GET /ws?machine=Motor%20MK7 HTTP/1.1\r\n` +
        `Host: 127.0.0.1:${srv.port}\r\n` +
        `Upgrade: websocket\r\n` +
        `Connection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\n` +
        `Sec-WebSocket-Version: 13\r\n\r\n`,
      );
    });
    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error('Silent socket was not terminated by heartbeat'));
    }, 1500);
    socket.on('close', () => {
      clearTimeout(timeout);
      resolve(true);
    });
    socket.on('error', () => {
      clearTimeout(timeout);
      resolve(true);
    });
  });

  assert.equal(silentClosed, true);
  assert.equal(healthy.ws.readyState, WebSocket.OPEN, 'responsive client should stay open');
});
