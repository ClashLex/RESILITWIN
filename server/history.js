import { readFile, rename, writeFile } from 'node:fs/promises';
import { HISTORY_LIMIT } from '../shared/simulation.mjs';

const DEVICE_SOURCES = new Set(['device', 'device-demo']);
const parsedTimestamps = new WeakMap();

export function getSampleTimestamp(sample) {
  if (!sample || typeof sample !== 'object') return NaN;
  let timestamp = parsedTimestamps.get(sample);
  if (timestamp === undefined) {
    timestamp = Date.parse(sample.timestamp);
    parsedTimestamps.set(sample, timestamp);
  }
  return timestamp;
}

export function insertHistorySample(history, data, limit = HISTORY_LIMIT) {
  const timestamp = Date.parse(data.timestamp);
  parsedTimestamps.set(data, timestamp);

  if (!history.length) {
    history.push(data);
    if (history.length > limit) history.shift();
    return;
  }

  const lastIndex = history.length - 1;
  const last = history[lastIndex];
  const lastTimestamp = getSampleTimestamp(last);

  if (timestamp > lastTimestamp) {
    history.push(data);
    if (history.length > limit) history.shift();
    return;
  }

  if (last.timestamp === data.timestamp) {
    history[lastIndex] = data;
    return;
  }

  if (Number.isNaN(timestamp)) {
    const existing = history.findIndex(sample => sample.timestamp === data.timestamp);
    if (existing >= 0) history.splice(existing, 1);
    history.push(data);
    if (history.length > limit) history.shift();
    return;
  }

  let lo = 0;
  let hi = history.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (getSampleTimestamp(history[mid]) <= timestamp) lo = mid + 1;
    else hi = mid;
  }

  let existing = -1;
  for (let i = lo - 1; i >= 0 && getSampleTimestamp(history[i]) === timestamp; i--) {
    if (history[i].timestamp === data.timestamp) {
      existing = i;
      break;
    }
  }

  if (existing >= 0) {
    if (existing === lo - 1) {
      history[existing] = data;
    } else {
      history.splice(existing, 1);
      history.splice(lo - 1, 0, data);
    }
    return;
  }

  history.splice(lo, 0, data);
  if (history.length > limit) history.shift();
}

export function getMachineHistory(states, machine) {
  return states.get(machine)?.history ?? null;
}

export function telemetryAvailability({ liveMode, connected, history }) {
  const latest = history.at(-1) ?? null;
  const hasDeviceHistory = history.some(sample => DEVICE_SOURCES.has(sample.dataSource));
  const lastSampleCurrent = Boolean(liveMode && connected && DEVICE_SOURCES.has(latest?.dataSource));
  const stale = Boolean(hasDeviceHistory && !lastSampleCurrent && (liveMode || DEVICE_SOURCES.has(latest?.dataSource)));
  return {
    liveMode,
    deviceStatus: !liveMode ? 'simulation' : connected ? 'connected' : 'disconnected',
    hasDeviceHistory,
    lastSampleCurrent,
    stale,
    staleReason: !stale ? null : !liveMode || connected ? 'awaiting-device-sample' : 'device-disconnected',
  };
}

export async function openHistory(file, states) {
  if (!file) return null;
  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    if (saved?.version !== 1) throw new Error('Unsupported history format');
    const now = Date.now();
    for (const [machine, state] of states) {
      if (!Array.isArray(saved.machines?.[machine])) continue;
      const samples = saved.machines[machine].filter(sample => {
        if (!sample) return false;
        const ts = Date.parse(sample.timestamp);
        if (!Number.isFinite(ts) || ts > now) return false;
        if (!['simulation', 'device', 'device-demo'].includes(sample.dataSource) ||
            !['NORMAL', 'WARNING', 'CRITICAL'].includes(sample.status) ||
            !['vibration', 'temperature', 'voltage', 'current', 'rul'].every(key => Number.isFinite(sample[key]))) {
          return false;
        }
        parsedTimestamps.set(sample, ts);
        return true;
      });
      if (samples.length) state.history = samples.sort((a, b) => getSampleTimestamp(a) - getSampleTimestamp(b)).slice(-HISTORY_LIMIT);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('Telemetry history could not be loaded; keeping the existing file and using memory.');
      return null;
    }
  }

  let writing = false;
  let warned = false;
  return async () => {
    if (writing) return;
    writing = true;
    try {
      const machines = Object.fromEntries(Array.from(states, ([machine, state]) => [machine, state.history]));
      const pending = `${file}.${process.pid}.tmp`;
      await writeFile(pending, JSON.stringify({ version: 1, machines }), { mode: 0o600 });
      await rename(pending, file);
      warned = false;
    } catch {
      if (!warned) console.warn('Telemetry history could not be saved; current readings are still available in memory.');
      warned = true;
    } finally {
      writing = false;
    }
  };
}
