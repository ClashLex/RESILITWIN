import { sourceLabel } from './telemetry.js';

function trend(points, field, threshold) {
  if (points.length < 3) return 'unknown';
  const change = points.at(-1)[field] - points[0][field];
  if (change > threshold) return 'increasing';
  return change < -threshold ? 'decreasing' : 'stable';
}

export function buildSnapshot(latest, history, alerts, liveMode, machine, connected = false, stale = false) {
  const samples = history.filter(point => point.dataSource === latest?.dataSource).slice(-10);
  return {
    machine,
    mode: sourceLabel(latest?.dataSource),
    liveModeRequested: liveMode,
    freshness: !latest ? 'unavailable' : stale ? 'last known' : 'current',
    transport: connected ? 'connected' : 'disconnected',
    timestamp: latest?.timestamp ?? null,
    sensors: {
      vibration: latest?.vibration ?? null,
      temperature: latest?.temperature ?? null,
      voltage: latest?.voltage ?? null,
      current: latest?.current ?? null,
      rul: latest?.rul ?? null,
      status: latest?.status ?? null,
    },
    recentAlerts: alerts.slice(0, 5).map(a => ({
      time: a.timestamp, severity: a.severity, message: a.message, source: a.dataSource,
    })),
    trendSummary: {
      vibrationTrend: trend(samples, 'vibration', 0.5),
      tempTrend: trend(samples, 'temperature', 2),
      lifeEstimate: 'Unvalidated vibration-derived index (0–100); no units of time.',
    },
  };
}
