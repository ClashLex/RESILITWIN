import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, postJson } from '../utils/api.js';
import { readAssistantStream } from '../utils/assistantStream.js';

const REPORT_MESSAGE = 'Summarize the critical vibration event, its data source, and what to verify using approved site procedures. Cite only the supplied readings.';
const COOLDOWN_MS = 30_000;
const ALERT_LIMIT = 30;

export default function useCriticalReports({ machine, snapshot, connected, stale, latest, enabled = true }) {
  const [aiAlerts, setAiAlerts] = useState([]);
  const lastCritical = useRef(new Map());
  const inFlight = useRef(new Map());
  const snapshotRef = useRef(snapshot);
  const currentRef = useRef({});
  snapshotRef.current = snapshot;
  currentRef.current = { machine, connected, stale, latest, enabled };

  const source = latest?.dataSource;
  const status = latest?.status;

  useEffect(() => {
    if (!enabled || status !== 'CRITICAL' || !connected || stale || source !== 'device') return;
    const key = `${machine}:${source}`;
    if (Date.now() - (lastCritical.current.get(key) ?? 0) < COOLDOWN_MS) return;
    if (inFlight.current.has(key)) return;

    const token = {};
    inFlight.current.set(key, token);
    const controller = new AbortController();
    const release = () => {
      if (inFlight.current.get(key) === token) inFlight.current.delete(key);
    };

    async function requestAlert() {
      try {
        // Check availability before spending a report request or starting a cooldown.
        const check = await apiFetch('/api/ai-status', { signal: controller.signal });
        if (!check.ok || controller.signal.aborted) return;
        const { online } = await check.json();
        if (!online || controller.signal.aborted) return;
        const current = currentRef.current;
        if (
          !current.enabled || current.machine !== machine ||
          current.latest?.status !== 'CRITICAL' || current.latest?.dataSource !== 'device' ||
          !current.connected || current.stale
        ) return;
        const now = Date.now();
        if (now - (lastCritical.current.get(key) ?? 0) < COOLDOWN_MS) return;
        lastCritical.current.set(key, now);
        const response = await postJson('/api/chat', {
          message: REPORT_MESSAGE,
          systemSnapshot: snapshotRef.current,
        }, { signal: controller.signal });
        if (!response.ok) return;
        let report = '';
        await readAssistantStream(response, part => { report = (report + part).slice(0, 32_000); });
        const content = report.trim();
        if (content && !controller.signal.aborted) {
          setAiAlerts(previous => [{ id: `${key}:${now}`, machine, content, ts: now, read: false }, ...previous].slice(0, ALERT_LIMIT));
        }
      } catch { /* Core telemetry remains available when AI is offline. */ }
      finally { release(); }
    }
    requestAlert();
    return () => {
      controller.abort();
      release();
    };
  }, [connected, enabled, machine, source, stale, status]);

  const ackAlert = useCallback(id => {
    setAiAlerts(items => items.map(alert => alert.id === id ? { ...alert, read: true } : alert));
  }, []);
  const machineAlerts = useMemo(() => aiAlerts.filter(alert => alert.machine === machine), [aiAlerts, machine]);
  const unread = machineAlerts.reduce((count, alert) => count + (alert.read ? 0 : 1), 0);

  return { machineAlerts, unread, ackAlert };
}
