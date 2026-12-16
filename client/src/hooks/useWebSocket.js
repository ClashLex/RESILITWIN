import { useCallback, useEffect, useRef, useState } from 'react';
import { socketUrl } from '../utils/api.js';
import { createSimulation, HISTORY_LIMIT } from '../../../shared/simulation.mjs';

const SENSOR_KEYS = ['vibration', 'temperature', 'voltage', 'current'];
const SAMPLE_TIMEOUT = 6000;
const ALERT_LIMIT = 200;
const DEVICE_SOURCES = new Set(['device', 'device-demo']);
const INITIAL = { latest: null, history: [], alerts: [], allAlerts: [], connected: false, initializing: true, isDemoMode: false, stale: false, staleReason: null };

const parsedTimestamps = new WeakMap();

export function getTimestampMs(item) {
  if (!item || typeof item !== 'object') return NaN;
  let timestamp = parsedTimestamps.get(item);
  if (timestamp === undefined) {
    timestamp = Date.parse(item.timestamp);
    parsedTimestamps.set(item, timestamp);
  }
  return timestamp;
}

export function normalizeSample(data) {
  const timestamp = data ? Date.parse(data.timestamp) : NaN;
  if (!Number.isFinite(timestamp)) return null;
  if (!SENSOR_KEYS.every((key) => Number.isFinite(data[key]))) return null;
  if (!['NORMAL', 'WARNING', 'CRITICAL'].includes(data.status)) return null;
  const dataSource = ['device', 'device-demo', 'simulation'].includes(data.dataSource)
    ? data.dataSource : data.source ? 'device' : 'simulation';
  const sample = { ...data, dataSource, rul: Number.isFinite(data.rul) ? Math.min(100, Math.max(0, data.rul)) : null };
  parsedTimestamps.set(sample, timestamp);
  return sample;
}

export function mergeSamples(current, incoming) {
  const byTimestamp = new Map(current.map(sample => [sample.timestamp, sample]));
  for (const sample of incoming) byTimestamp.set(sample.timestamp, sample);
  const merged = [...byTimestamp.values()];
  let ordered = true;
  for (let i = 1; i < merged.length; i++) {
    if (getTimestampMs(merged[i - 1]) > getTimestampMs(merged[i])) {
      ordered = false;
      break;
    }
  }
  if (!ordered) merged.sort((a, b) => getTimestampMs(a) - getTimestampMs(b));
  return merged.slice(-HISTORY_LIMIT);
}

function sampleKey(sample) {
  return `${sample.timestamp}|${sample.dataSource}|${sample.status}`;
}

function makeAlert(data, previous) {
  if (data.status === previous?.status && data.dataSource === previous?.dataSource) return null;
  if (data.status === 'NORMAL' && (!previous || previous.dataSource !== data.dataSource)) return null;
  const message = data.status === 'NORMAL'
    ? 'Vibration returned to the normal band'
    : `${data.status === 'CRITICAL' ? 'Critical' : 'Elevated'} vibration · ${data.vibration.toFixed(2)} mm/s`;
  const alert = {
    id: `${data.dataSource}:${data.timestamp}:${data.status}`,
    timestamp: data.timestamp,
    severity: data.status,
    message,
    dataSource: data.dataSource,
  };
  parsedTimestamps.set(alert, getTimestampMs(data));
  return alert;
}

export function recordAlerts(samples, merged, currentAlerts, knownSampleKeys) {
  if (!samples.length) return currentAlerts;
  let mergedIndexByKey = null;
  let existingIds = null;
  let added = null;

  for (const sample of samples) {
    const key = sampleKey(sample);
    if (knownSampleKeys.has(key)) continue;
    knownSampleKeys.add(key);
    if (!mergedIndexByKey) {
      mergedIndexByKey = new Map();
      for (let i = 0; i < merged.length; i++) {
        const mergedKey = sampleKey(merged[i]);
        if (!mergedIndexByKey.has(mergedKey)) mergedIndexByKey.set(mergedKey, i);
      }
    }
    const index = mergedIndexByKey.get(key);
    const alert = makeAlert(sample, index !== undefined && index > 0 ? merged[index - 1] : null);
    if (alert) {
      if (!existingIds) existingIds = new Set(currentAlerts.map(item => item.id));
      if (!existingIds.has(alert.id)) {
        existingIds.add(alert.id);
        if (!added) added = [];
        added.push(alert);
      }
    }
  }

  while (knownSampleKeys.size > HISTORY_LIMIT * 3) {
    knownSampleKeys.delete(knownSampleKeys.values().next().value);
  }

  if (!added) return currentAlerts;
  return [...currentAlerts, ...added]
    .sort((a, b) => getTimestampMs(b) - getTimestampMs(a))
    .slice(0, ALERT_LIMIT);
}

export function visibleSamples(history, liveMode) {
  const lastIndex = liveMode === true
    ? history.findLastIndex(sample => DEVICE_SOURCES.has(sample.dataSource))
    : liveMode === false
      ? history.findLastIndex(sample => sample.dataSource === 'simulation')
      : history.length - 1;
  if (lastIndex < 0) return [];
  const window = history.slice(0, lastIndex + 1);
  const source = window.at(-1).dataSource;
  return window.slice(window.findLastIndex(sample => sample.dataSource !== source) + 1);
}

export function useWebSocket(machine = 'Motor MK7', { enabled = true } = {}) {
  const [state, setState] = useState(INITIAL);
  const runAnomaly = useRef(null);
  const retained = useRef(new Map());
  const triggerLocalAnomaly = useCallback(() => runAnomaly.current?.(), []);

  useEffect(() => {
    if (!enabled) return;
    const previous = retained.current.get(machine);
    setState({ ...INITIAL, machine });
    let socket;
    let disposed = false;
    let demoTimer;
    let retryTimer;
    let watchdog;
    let usingDemo = false;
    let connected = false;
    let availability = previous?.availability ?? null;
    let latestDeviceStream = false;
    let serverHistory = previous?.history ?? [];
    let demoHistory = [];
    let allAlerts = previous?.alerts ?? [];
    const knownSampleKeys = new Set(previous?.sampleKeys);
    const simulate = createSimulation(machine, 'demo');
    let cachedVisibleInput = null;
    let cachedVisibleMode = undefined;
    let cachedVisibleOutput = [];

    function publish() {
      let history;
      if (usingDemo) {
        history = demoHistory;
      } else {
        const liveMode = availability?.liveMode;
        if (cachedVisibleInput !== serverHistory || cachedVisibleMode !== liveMode) {
          cachedVisibleInput = serverHistory;
          cachedVisibleMode = liveMode;
          cachedVisibleOutput = visibleSamples(serverHistory, liveMode);
        }
        history = cachedVisibleOutput;
      }
      const latest = history.at(-1) ?? null;
      const isDevice = DEVICE_SOURCES.has(latest?.dataSource);
      const stale = !usingDemo && Boolean(latest) && (!connected || (isDevice && (availability ? availability.stale : !latestDeviceStream)));
      const staleReason = stale
        ? (!connected ? 'connection-lost' : availability?.staleReason ?? 'awaiting-device-sample')
        : !latest && availability?.liveMode ? 'awaiting-device-sample' : null;
      setState({
        machine,
        history,
        latest,
        alerts: allAlerts.slice(0, 5),
        allAlerts,
        connected,
        initializing: false,
        isDemoMode: usingDemo,
        stale,
        staleReason,
      });
    }

    function retainDeviceReadings() {
      return availability?.liveMode ?? DEVICE_SOURCES.has(serverHistory.at(-1)?.dataSource);
    }

    function recordDemo(sample) {
      demoHistory = mergeSamples(demoHistory, [sample]);
      allAlerts = recordAlerts([sample], demoHistory, allAlerts, knownSampleKeys);
      publish();
    }

    function startDemo() {
      if (usingDemo || disposed || retainDeviceReadings()) return;
      usingDemo = true;
      const now = Date.now();
      demoHistory = Array.from({ length: HISTORY_LIMIT }, (_, i) => simulate(now - (HISTORY_LIMIT - i - 1) * 1000));
      allAlerts = recordAlerts(demoHistory, demoHistory, allAlerts, knownSampleKeys);
      publish();
      demoTimer = setInterval(() => recordDemo(simulate()), 1000);
    }

    function stopDemo() {
      if (!usingDemo) return;
      usingDemo = false;
      clearInterval(demoTimer);
    }

    function connect() {
      if (disposed) return;
      try {
        socket = new WebSocket(socketUrl(machine));
      } catch {
        retry();
        return;
      }
      const current = socket;
      const armWatchdog = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => current.close(), SAMPLE_TIMEOUT);
      };
      armWatchdog();
      current.onerror = () => current.close();
      current.onclose = () => {
        clearTimeout(watchdog);
        retry();
      };
      current.onmessage = ({ data }) => {
        if (disposed || socket !== current) return;
        let message;
        try { message = JSON.parse(data); } catch { return; }
        const type = message?.type;
        const samples = type === 'history' && Array.isArray(message.data)
          ? message.data.map(normalizeSample).filter(Boolean)
          : type === 'sensor' ? [normalizeSample(message.data)].filter(Boolean) : [];
        if (!samples.length && type !== 'status' && type !== 'history') return;
        if (typeof message.availability?.liveMode === 'boolean') availability = message.availability;
        if (type === 'history') latestDeviceStream = false;
        if (type === 'sensor') latestDeviceStream = DEVICE_SOURCES.has(samples[0]?.dataSource);
        armWatchdog();
        stopDemo();
        connected = true;
        if (samples.length) {
          const merged = mergeSamples(serverHistory, samples);
          allAlerts = recordAlerts(samples, merged, allAlerts, knownSampleKeys);
          serverHistory = merged;
        }
        publish();
      };
    }

    function retry() {
      if (disposed) return;
      connected = false;
      if (retainDeviceReadings()) publish();
      else startDemo();
      retryTimer = setTimeout(connect, 3000);
    }

    runAnomaly.current = () => {
      if (!usingDemo) return false;
      recordDemo(simulate(Date.now(), true));
      return true;
    };
    if (serverHistory.length) publish();
    retryTimer = setTimeout(connect, 0);
    return () => {
      disposed = true;
      retained.current.set(machine, { availability, history: serverHistory, alerts: allAlerts, sampleKeys: knownSampleKeys });
      runAnomaly.current = null;
      clearTimeout(retryTimer);
      clearTimeout(watchdog);
      clearInterval(demoTimer);
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.onmessage = null;
        socket.close();
      }
    };
  }, [machine, enabled]);

  return { ...(enabled && state.machine === machine ? state : INITIAL), triggerLocalAnomaly };
}
