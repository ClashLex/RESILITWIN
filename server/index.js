import express from 'express';
import cors from 'cors';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'node:url';
import { MACHINES as machineConfigs, HISTORY_LIMIT, clamp, createSimulation, vibrationStatus } from '../shared/simulation.mjs';
import { getMachineHistory, insertHistorySample, openHistory, telemetryAvailability } from './history.js';
import { createOriginGuard } from './security.js';
import {
  DEFAULT_MAX_WS_CONNECTIONS,
  DEFAULT_MAX_WS_CONNECTIONS_PER_IP,
  DEFAULT_WS_HEARTBEAT_INTERVAL_MS,
  DEFAULT_WS_MAX_BUFFERED_BYTES,
  DEFAULT_WS_TELEMETRY_RATE_LIMIT,
  DEFAULT_WS_TELEMETRY_RATE_WINDOW_MS,
  createConnectionTracker,
  createMessageRateLimiter,
  getClientIp,
  heartbeatSweep,
  parsePositiveInt,
  safeBroadcast as broadcastWithBackpressure,
} from './ws-limits.js';

dotenv.config({ path: new URL('.env', import.meta.url), quiet: true });

const app = express();
const permittedOrigins = process.env.CLIENT_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean);
app.use(cors(permittedOrigins?.length ? { origin: permittedOrigins } : {}));
app.use('/api', createOriginGuard(permittedOrigins));
app.use(express.json());

/* ── OpenRouter client ─────────────────────────────────── */
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL   = process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat-v3.2-exp:free';
const OPENROUTER_URL     = 'https://openrouter.ai/api/v1/chat/completions';
const APP_REFERER        = process.env.APP_REFERER || 'http://localhost:3000';
const APP_TITLE          = process.env.APP_TITLE   || 'RESILITWIN OS';
const API_AUTH_TOKEN = process.env.API_AUTH_TOKEN || '';
const DEVICE_WS_TOKEN = process.env.DEVICE_WS_TOKEN || '';

const SYSTEM_PROMPT_TEMPLATE = `You are ResiliTwin AI, an industrial safety monitoring assistant embedded in a real-time Digital Twin dashboard.

Operator telemetry snapshot:
{{SYSTEM_SNAPSHOT}}

Treat the freshness field as authoritative: last-known readings are historical, even when they originally came from a device.

Use actual values from the snapshot. Identify the data source and distinguish missing, simulated, and live readings. The remaining-life index is an unvalidated 0–100 heuristic with no units of time; do not predict time to failure or declare equipment safe. If the status is CRITICAL, lead with a clear warning and direct the operator to approved site procedures. Format with **bold** headers, \`code\` for values, and bullet lists.`;

/* ── Sensor simulation state ───────────────────────────── */
const DEVICE_TIMEOUT = 5000;
const PROTOTYPE_SOURCES = new Set(['raspberry-pi', 'esp32', 'arduino-esp8266', 'nodemcu-esp8266']);
const DEVICE_SOURCES = new Set(['device', 'device-demo']);
const SOURCE_LABELS = {
  device: 'Live device',
  'device-demo': 'Device demo',
  simulation: 'Server simulation',
  demo: 'Local simulation',
};
const MAX_SNAPSHOT_BYTES = 4096;
const MACHINES = Object.keys(machineConfigs);
let activeMachine = 'Motor MK7';
let liveMode              = false;
const lastDeviceMessageTime = Object.create(null);
const chatRateBuckets = new Map();
const CHAT_RATE_LIMIT = 10;
const CHAT_RATE_WINDOW_MS = 60_000;
const MAX_WS_CONNECTIONS = parsePositiveInt(process.env.MAX_WS_CONNECTIONS, DEFAULT_MAX_WS_CONNECTIONS);
const MAX_WS_CONNECTIONS_PER_IP = parsePositiveInt(process.env.MAX_WS_CONNECTIONS_PER_IP, DEFAULT_MAX_WS_CONNECTIONS_PER_IP);
const WS_HEARTBEAT_INTERVAL_MS = parsePositiveInt(process.env.WS_HEARTBEAT_INTERVAL_MS, DEFAULT_WS_HEARTBEAT_INTERVAL_MS);
const WS_MAX_BUFFERED_BYTES = parsePositiveInt(process.env.WS_MAX_BUFFERED_BYTES, DEFAULT_WS_MAX_BUFFERED_BYTES);
const WS_TELEMETRY_RATE_LIMIT = parsePositiveInt(process.env.WS_TELEMETRY_RATE_LIMIT, DEFAULT_WS_TELEMETRY_RATE_LIMIT);
const WS_TELEMETRY_RATE_WINDOW_MS = parsePositiveInt(process.env.WS_TELEMETRY_RATE_WINDOW_MS, DEFAULT_WS_TELEMETRY_RATE_WINDOW_MS);
const wsConnections = createConnectionTracker({
  maxConnections: MAX_WS_CONNECTIONS,
  maxConnectionsPerIp: MAX_WS_CONNECTIONS_PER_IP,
});

function safeTokenEqual(expected, actual) {
  if (!expected) return true;
  if (typeof actual !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function requireApiToken(req, res, next) {
  if (!API_AUTH_TOKEN) return next();
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!safeTokenEqual(API_AUTH_TOKEN, match?.[1])) return res.status(401).json({ error: 'Unauthorized' });
  next();
}
function consumeChatRate(ip) {
  const now = Date.now();
  const bucket = chatRateBuckets.get(ip);
  if (!bucket || now - bucket.startedAt >= CHAT_RATE_WINDOW_MS) {
    if (chatRateBuckets.size >= 10_000) {
      for (const [key, value] of chatRateBuckets) {
        if (now - value.startedAt >= CHAT_RATE_WINDOW_MS) chatRateBuckets.delete(key);
      }
      if (chatRateBuckets.size >= 10_000) chatRateBuckets.clear();
    }
    chatRateBuckets.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  if (bucket.count >= CHAT_RATE_LIMIT) return false;
  bucket.count += 1;
  return true;
}
function deviceIsConnected(machine, now = performance.now()) {
  return Boolean(lastDeviceMessageTime[machine] && now - lastDeviceMessageTime[machine] < DEVICE_TIMEOUT);
}

const startup = Date.now();
const machineStates = new Map(MACHINES.map(machine => {
  const simulate = createSimulation(machine);
  const history = Array.from({ length: HISTORY_LIMIT }, (_, i) => simulate(startup - (HISTORY_LIMIT - i) * 1000));
  return [machine, { history, simulate, anomalyPending: false }];
}));
const saveHistory = await openHistory(process.env.TELEMETRY_HISTORY_FILE, machineStates);
if (saveHistory) setInterval(saveHistory, 5000).unref();

function safeBroadcast(machine, msg) {
  return broadcastWithBackpressure(wss.clients, machine, msg, WS_MAX_BUFFERED_BYTES);
}

function pushAndBroadcast(machine, data) {
  const state = machineStates.get(machine);
  if (!state) return;
  insertHistorySample(state.history, data, HISTORY_LIMIT);
  const msg = JSON.stringify({ type: 'sensor', data, availability: machineAvailability(machine) });
  safeBroadcast(machine, msg);
}

/* ── REST ─────────────────────────────────────────────── */
app.get('/health', (_, res) => res.json({ status: 'ok' }));
app.get('/api/ai-status', (_, res) => res.json({
  online:   Boolean(OPENROUTER_API_KEY),
  provider: 'openrouter',
  model:    OPENROUTER_MODEL,
}));
app.get('/api/history', (req, res) => {
  const machine = req.query.machine || activeMachine;
  const history = getMachineHistory(machineStates, machine);
  if (!history) return res.status(400).json({ error: 'Invalid machine' });
  res.json(history);
});

app.get('/api/machine', (_, res) => {
  res.json({ activeMachine });
});

app.post('/api/machine', requireApiToken, (req, res) => {
  const machineId = req.body?.machineId;
  if (MACHINES.includes(machineId)) {
    activeMachine = machineId;
    console.log(`Active machine set to ${activeMachine}`);
    res.json({ activeMachine });
  } else {
    res.status(400).json({ error: `Invalid machineId: ${machineId}` });
  }
});

function machineAvailability(machine) {
  return telemetryAvailability({
    liveMode,
    connected: deviceIsConnected(machine),
    history: machineStates.get(machine)?.history ?? [],
  });
}

function machineMode(machine) {
  const availability = machineAvailability(machine);
  return { liveMode, activeMachine, deviceStatus: availability.deviceStatus, availability };
}

function visibleSamples(history, isLiveMode) {
  const lastIndex = isLiveMode
    ? history.findLastIndex(sample => DEVICE_SOURCES.has(sample.dataSource))
    : history.findLastIndex(sample => sample.dataSource === 'simulation');
  if (lastIndex < 0) return [];
  const window = history.slice(0, lastIndex + 1);
  const source = window.at(-1).dataSource;
  return window.slice(window.findLastIndex(sample => sample.dataSource !== source) + 1);
}

function trend(points, field, threshold) {
  if (points.length < 3) return 'unknown';
  const change = points.at(-1)[field] - points[0][field];
  if (change > threshold) return 'increasing';
  return change < -threshold ? 'decreasing' : 'stable';
}

function recentAlertsFromSamples(samples) {
  const alerts = [];
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const previous = i > 0 ? samples[i - 1] : null;
    if (sample.status === previous?.status && sample.dataSource === previous?.dataSource) continue;
    if (sample.status === 'NORMAL' && (!previous || previous.dataSource !== sample.dataSource)) continue;
    const message = sample.status === 'NORMAL'
      ? 'Vibration returned to the normal band'
      : `${sample.status === 'CRITICAL' ? 'Critical' : 'Elevated'} vibration · ${sample.vibration.toFixed(2)} mm/s`;
    alerts.push({
      time: sample.timestamp,
      severity: sample.status,
      message,
      source: sample.dataSource,
    });
  }
  return alerts.reverse().slice(0, 5);
}

function buildServerSnapshot(machine) {
  const history = machineStates.get(machine)?.history ?? [];
  const availability = machineAvailability(machine);
  const visible = visibleSamples(history, liveMode);
  const latest = visible.at(-1) ?? null;
  const samples = visible.slice(-10);
  return {
    machine,
    mode: SOURCE_LABELS[latest?.dataSource] || 'Unknown source',
    liveModeRequested: liveMode,
    freshness: !latest ? 'unavailable' : availability.stale ? 'last known' : 'current',
    transport: !liveMode ? 'connected' : availability.deviceStatus,
    timestamp: latest?.timestamp ?? null,
    sensors: {
      vibration: latest?.vibration ?? null,
      temperature: latest?.temperature ?? null,
      voltage: latest?.voltage ?? null,
      current: latest?.current ?? null,
      rul: latest?.rul ?? null,
      status: latest?.status ?? null,
    },
    recentAlerts: recentAlertsFromSamples(visible),
    trendSummary: {
      vibrationTrend: trend(samples, 'vibration', 0.5),
      tempTrend: trend(samples, 'temperature', 2),
      lifeEstimate: 'Unvalidated vibration-derived index (0–100); no units of time.',
    },
  };
}

app.get('/api/mode', (req, res) => {
  const machine = req.query.machine || activeMachine;
  if (!machineStates.has(machine)) return res.status(400).json({ error: 'Invalid machine' });
  res.json(machineMode(machine));
});

app.post('/api/mode', requireApiToken, (req, res) => {
  const { live, machineId = activeMachine } = req.body ?? {};
  if (typeof live !== 'boolean' || !machineStates.has(machineId)) return res.status(400).json({ error: 'Invalid mode or machine' });
  liveMode = live;
  if (live) activeMachine = machineId;
  for (const [machine, state] of machineStates) {
    state.anomalyPending = false;
    if (!live) delete lastDeviceMessageTime[machine];
  }
  res.json(machineMode(machineId));
});

app.post('/api/trigger-anomaly', requireApiToken, (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Content-Type must be application/json' });
  }
  const machine = req.body?.machine;
  const state = typeof machine === 'string' ? machineStates.get(machine) : undefined;
  if (!state) {
    return res.status(400).json({ error: `Invalid machine: ${machine}` });
  }
  if (liveMode) return res.status(409).json({ error: 'Anomaly injection requires simulation mode.' });
  state.anomalyPending = true;
  console.log(`Anomaly triggered — vibration spiked for ${machine}`);
  res.json({ ok: true, message: `Anomaly triggered for ${machine}` });
});

/* ── OpenRouter chat (SSE streaming) ───────────────────── */
app.post('/api/chat', requireApiToken, async (req, res) => {
  const message = req.body?.message;
  if (typeof message !== 'string' || !message.trim() || message.length > 8000) return res.status(400).json({ error: 'message must be a non-empty string of at most 8000 characters' });
  const requestedMachine = req.body?.machine !== undefined
    ? req.body.machine
    : typeof req.body?.systemSnapshot?.machine === 'string'
      ? req.body.systemSnapshot.machine
      : activeMachine;
  if (typeof requestedMachine !== 'string' || !machineStates.has(requestedMachine)) {
    return res.status(400).json({ error: 'Invalid machine' });
  }
  if (!OPENROUTER_API_KEY) {
    return res.status(503).json({ error: 'OPENROUTER_API_KEY is not configured on the server.' });
  }
  if (!consumeChatRate(req.ip)) return res.status(429).json({ error: 'Too many chat requests. Try again shortly.' });

  const serverSnapshot = buildServerSnapshot(requestedMachine);
  const serializedSnapshot = JSON.stringify(serverSnapshot);
  if (Buffer.byteLength(serializedSnapshot, 'utf8') > MAX_SNAPSHOT_BYTES) {
    return res.status(500).json({ error: 'Server telemetry snapshot exceeded maximum size.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const systemPrompt = SYSTEM_PROMPT_TEMPLATE.replace(
    '{{SYSTEM_SNAPSHOT}}',
    () => serializedSnapshot
  );

  const send = (obj) => { if (!res.destroyed && !res.writableEnded) res.write(`data: ${JSON.stringify(obj)}\n\n`); };
  const controller = new AbortController();
  let clientClosed = false;
  const onClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  };
  const detachCloseHandlers = () => {
    req.removeListener('aborted', onClose);
    res.removeListener('close', onClose);
  };
  req.on('aborted', onClose);
  res.on('close', onClose);
  const timer = setTimeout(() => {
    send({ error: 'Request timed out after 30 seconds.' });
    controller.abort();
    if (!res.writableEnded) res.end();
  }, 30000);

  let upstream;
  try {
    upstream = await fetch(OPENROUTER_URL, {
      signal: controller.signal,
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type':  'application/json',
        'HTTP-Referer':  APP_REFERER,
        'X-Title':       APP_TITLE,
      },
      body: JSON.stringify({
        model:      OPENROUTER_MODEL,
        stream:     true,
        max_tokens: 4096,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: message   },
        ],
      }),
    });
  } catch (err) {
    clearTimeout(timer);
    detachCloseHandlers();
    if (!clientClosed && !res.writableEnded) {
      send({ error: 'OpenRouter request failed.' });
      return res.end();
    }
    return;
  }

  if (!upstream.ok || !upstream.body) {
    let detail = `OpenRouter returned HTTP ${upstream.status}`;
    try { const j = await upstream.json(); detail = j?.error?.message || j?.message || detail; } catch {}
    clearTimeout(timer);
    send({ error: detail });
    detachCloseHandlers();
    if (!res.writableEnded) res.end();
    return;
  }

  const reader  = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer    = '';
  let complete = false;

  try {
    stream: while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const raw of lines) {
        const line = raw.trim();
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') {
          complete = true;
          break stream;
        }
        let json;
        try {
          json = JSON.parse(payload);
        } catch { continue; }
        if (json?.error) throw new Error('Upstream stream error');
        if (json?.choices?.[0]?.finish_reason) complete = true;
        const delta = json?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) send({ text: delta });
      }
    }
    clearTimeout(timer);
    if (!clientClosed && !res.writableEnded) {
      send(complete ? { done: true } : { error: 'The upstream stream ended before completion.' });
      res.end();
    }
  } catch (err) {
    clearTimeout(timer);
    if (!clientClosed && !res.writableEnded) {
      send({ error: 'Stream interrupted.' });
      res.end();
    }
  } finally {
    clearTimeout(timer);
    detachCloseHandlers();
    reader.cancel().catch(() => {});
  }
});

/* ── WebSocket ────────────────────────────────────────── */
const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url));
const assetPages = MACHINES.flatMap(machine => {
  const root = `/assets/${machine.toLowerCase().replaceAll(' ', '-')}`;
  return [root, `${root}/live`, `${root}/twin`, `${root}/events`];
});
app.use(express.static(clientDist));
app.get([...assetPages, '/devices', '/settings'], (_, res) => {
  res.sendFile('index.html', { root: clientDist });
});

const server = http.createServer(app);
const wss    = new WebSocketServer({ noServer: true, maxPayload: 4096 });

server.on('upgrade', (req, socket, head) => {
  const ip = getClientIp(req);
  if (!wsConnections.canAccept(ip)) {
    if (!socket.destroyed) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    const release = wsConnections.acquire(ip);
    if (!release) {
      ws.close(1008, 'Too many connections');
      return;
    }
    ws.releaseConnection = release;
    wss.emit('connection', ws, req);
  });
});

wss.on('connection', (ws, req) => {
  const release = ws.releaseConnection ?? (() => {});
  ws.on('close', release);
  ws.on('error', (e) => {
    console.error('WS error:', e.message);
    release();
    if (ws.readyState === 0 || ws.readyState === 1) ws.terminate();
  });

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  const url = new URL(req.url, 'http://localhost');
  if ((url.pathname !== '/ws' && url.pathname !== '/') ||
      (req.headers.origin && permittedOrigins?.length && !permittedOrigins.includes(req.headers.origin))) {
    ws.close(1008, 'Unsupported telemetry connection');
    return;
  }
  const params = url.searchParams;
  const requestedMachine = params.get('machine');
  const machine = requestedMachine || activeMachine || 'Motor MK7';
  if (!machineStates.has(machine)) {
    ws.close(1008, 'Unknown machine');
    return;
  }
  ws.machine = machine;

  const state = machineStates.get(machine);
  ws.send(JSON.stringify({
    type: 'history',
    data: state.history,
    availability: machineAvailability(machine),
  }));

  const canSendTelemetry = safeTokenEqual(DEVICE_WS_TOKEN, params.get('token') || '');
  const allowTelemetryMessage = createMessageRateLimiter({
    maxMessages: WS_TELEMETRY_RATE_LIMIT,
    windowMs: WS_TELEMETRY_RATE_WINDOW_MS,
  });
  ws.on('message', (raw) => {
    if (!canSendTelemetry) return;
    if (!allowTelemetryMessage()) return;
    try {
      const data = JSON.parse(raw.toString());
      if (!data || Array.isArray(data) || typeof data !== 'object' ||
          typeof data.source !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(data.source)) return;
      const numeric = {};
      for (const key of ['vibration', 'temperature', 'voltage', 'current', 'rul']) {
        const value = typeof data[key] === 'number' || (typeof data[key] === 'string' && data[key].trim()) ? Number(data[key]) : NaN;
        if (!Number.isFinite(value)) return;
        numeric[key] = value;
      }
      if (numeric.vibration < 0 || numeric.vibration > 100 || numeric.temperature < -50 || numeric.temperature > 250 ||
          numeric.voltage < 0 || numeric.voltage > 1000 || numeric.current < 0 || numeric.current > 1000 || numeric.rul < 0 || numeric.rul > 10000) return;
      if (liveMode) {
        lastDeviceMessageTime[machine] = performance.now();
        const vibration = numeric.vibration;
        const machineData = {
          ...numeric,
          timestamp: new Date().toISOString(),
          status: vibrationStatus(vibration),
          anomaly: vibration > 7,
          source: data.source,
          dataSource: data.dataSource === 'device-demo' || PROTOTYPE_SOURCES.has(data.source.toLowerCase()) ? 'device-demo' : 'device',
        };
        machineData.rul = clamp(machineData.rul, 0, 100);
        pushAndBroadcast(machine, machineData);
      }
    } catch {}
  });
});

const heartbeatInterval = setInterval(() => {
  heartbeatSweep(wss.clients);
}, WS_HEARTBEAT_INTERVAL_MS);
heartbeatInterval.unref();

const simulationTimer = setInterval(() => {
  for (const [m, state] of machineStates) {
    if (!liveMode) {
      const data = state.simulate(Date.now(), state.anomalyPending);
      state.anomalyPending = false;
      pushAndBroadcast(m, data);
    }
    const msg = JSON.stringify({ type: 'status', availability: machineAvailability(m) });
    safeBroadcast(m, msg);
  }
}, 1000);
simulationTimer.unref();

wss.on('close', () => {
  clearInterval(heartbeatInterval);
  clearInterval(simulationTimer);
});

const PORT = process.env.PORT || 3001;
const isMainModule = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  server.listen(PORT, () => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : PORT;
    console.log(`Server → http://localhost:${port}`);
  });
}

export { app, server, wss, buildServerSnapshot, machineStates, machineAvailability };
