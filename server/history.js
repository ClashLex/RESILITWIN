import { readFile, rename, writeFile } from 'node:fs/promises';
import { HISTORY_LIMIT } from '../shared/simulation.mjs';

const DEVICE_SOURCES = new Set(['device', 'device-demo']);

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
      const samples = saved.machines[machine].filter(sample =>
        sample && Number.isFinite(Date.parse(sample.timestamp)) && Date.parse(sample.timestamp) <= now &&
        ['simulation', 'device', 'device-demo'].includes(sample.dataSource) &&
        ['NORMAL', 'WARNING', 'CRITICAL'].includes(sample.status) &&
        ['vibration', 'temperature', 'voltage', 'current', 'rul'].every(key => Number.isFinite(sample[key])),
      );
      if (samples.length) state.history = samples.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)).slice(-HISTORY_LIMIT);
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
