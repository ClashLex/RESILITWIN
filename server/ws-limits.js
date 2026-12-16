export const DEFAULT_MAX_WS_CONNECTIONS = 100;
export const DEFAULT_MAX_WS_CONNECTIONS_PER_IP = 20;
export const DEFAULT_WS_HEARTBEAT_INTERVAL_MS = 30_000;
export const DEFAULT_WS_MAX_BUFFERED_BYTES = 64 * 1024;
export const DEFAULT_WS_TELEMETRY_RATE_LIMIT = 10;
export const DEFAULT_WS_TELEMETRY_RATE_WINDOW_MS = 1000;

export function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getClientIp(req) {
  return req?.socket?.remoteAddress || 'unknown';
}

export function createConnectionTracker({
  maxConnections = DEFAULT_MAX_WS_CONNECTIONS,
  maxConnectionsPerIp = DEFAULT_MAX_WS_CONNECTIONS_PER_IP,
} = {}) {
  let total = 0;
  const byIp = new Map();

  function canAccept(ip) {
    return total < maxConnections && (byIp.get(ip) || 0) < maxConnectionsPerIp;
  }

  function acquire(ip) {
    if (!canAccept(ip)) return null;
    total += 1;
    byIp.set(ip, (byIp.get(ip) || 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      total = Math.max(0, total - 1);
      const next = (byIp.get(ip) || 0) - 1;
      if (next <= 0) byIp.delete(ip);
      else byIp.set(ip, next);
    };
  }

  function stats() {
    return { total, perIp: new Map(byIp) };
  }

  return { canAccept, acquire, stats };
}

export function createMessageRateLimiter({
  maxMessages = DEFAULT_WS_TELEMETRY_RATE_LIMIT,
  windowMs = DEFAULT_WS_TELEMETRY_RATE_WINDOW_MS,
  now = () => Date.now(),
} = {}) {
  const timestamps = [];
  return function allowMessage() {
    const current = now();
    while (timestamps.length > 0 && current - timestamps[0] >= windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxMessages) return false;
    timestamps.push(current);
    return true;
  };
}

export function safeBroadcast(clients, machine, msg, maxBufferedBytes = DEFAULT_WS_MAX_BUFFERED_BYTES) {
  let sent = 0;
  let skipped = 0;
  for (const client of clients) {
    if (client.readyState !== 1 || client.machine !== machine) continue;
    if (client.bufferedAmount > maxBufferedBytes) {
      skipped += 1;
      continue;
    }
    try {
      client.send(msg);
      sent += 1;
    } catch {
      client.terminate?.();
    }
  }
  return { sent, skipped };
}

export function heartbeatSweep(clients) {
  let pinged = 0;
  let terminated = 0;
  for (const ws of clients) {
    if (ws.readyState !== 1) continue;
    if (ws.isAlive === false) {
      terminated += 1;
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    pinged += 1;
    try {
      ws.ping();
    } catch {
      ws.terminate();
    }
  }
  return { pinged, terminated };
}
