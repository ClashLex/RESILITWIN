import React, { useMemo } from 'react';
import { VIBRATION_LIMITS } from '../../../shared/simulation.mjs';
import { getTimestampMs } from '../hooks/useWebSocket.js';
import SignalPlot from './SignalPlot.jsx';
import { sourceLabel } from '../utils/telemetry.js';

const EMPTY_HISTORY = [];

export function recordingWindow(history) {
  const samples = [];
  let ordered = true;
  let prevTimestamp = -Infinity;

  for (let i = 0; i < history.length; i++) {
    const sample = history[i];
    const timestamp = getTimestampMs(sample);
    if (!Number.isFinite(timestamp) || !Number.isFinite(sample.vibration)) continue;
    if (timestamp < prevTimestamp) ordered = false;
    prevTimestamp = timestamp;
    samples.push(sample);
  }

  if (!ordered) samples.sort((a, b) => getTimestampMs(a) - getTimestampMs(b));
  if (!samples.length) return { samples, start: null, end: null };
  return {
    samples,
    start: new Date(getTimestampMs(samples[0])).toISOString(),
    end: new Date(getTimestampMs(samples[samples.length - 1])).toISOString(),
  };
}

export default function TrendChart({ history = EMPTY_HISTORY, stale = false, source, pinnedTime, onPinChange }) {
  const window = useMemo(() => recordingWindow(history), [history]);
  const sources = [...new Set(window.samples.map(sample => sample.dataSource).filter(Boolean))];
  if (!sources.length && source) sources.push(source);
  const sourceText = sources.map(sourceLabel).join(' · ') || 'Unknown source';
  const windowLabel = window.start && window.end
    ? `${window.start} to ${window.end}; ${window.samples.length} samples`
    : `${window.samples.length} retained ${window.samples.length === 1 ? 'sample' : 'samples'}`;
  const freshness = stale ? 'Last known' : window.samples.length ? 'Current' : 'Awaiting readings';

  return (
    <section id="vibration-history" className="an-panel an-trend" aria-labelledby="an-trend-title" tabIndex={-1}>
      <header className="an-panel-heading an-trend-heading">
        <h2 id="an-trend-title">Vibration (mm/s)</h2>
        <span className="an-chart-freshness">{freshness}</span>
      </header>
      <div className="an-chart-context">
        <p><strong>Recording window (UTC)</strong>
          {window.start && window.end ? (
            <span className="an-chart-window">
              <time dateTime={window.start}>{window.start}</time>
              <span aria-hidden="true"> → </span>
              <time dateTime={window.end}>{window.end}</time>
              <span> · {window.samples.length} samples</span>
            </span>
          ) : <span className="an-chart-window">{windowLabel}</span>}
        </p>
        <p><strong>Source</strong><span>{sourceText}</span></p>
      </div>
      <div className="an-chart">
        <SignalPlot data={history} valueKey="vibration" unit="mm/s" digits={3} scale={[0, 10, 5]} mode="line"
          ariaLabel={`Vibration history chart. ${windowLabel}. Source: ${sourceText}. ${stale ? 'Last known data.' : window.samples.length ? 'Current data.' : 'Waiting for readings.'}`}
          thresholds={[{ value: VIBRATION_LIMITS.warning, label: `Warning ≥ ${VIBRATION_LIMITS.warning}`, kind: 'warning' }, { value: VIBRATION_LIMITS.critical, label: `Critical > ${VIBRATION_LIMITS.critical}`, kind: 'critical' }]}
          pinnedTime={pinnedTime} onPinChange={onPinChange} />
      </div>
    </section>
  );
}
