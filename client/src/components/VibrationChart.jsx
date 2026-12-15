import React from 'react';
import { VIBRATION_LIMITS } from '../../../shared/simulation.mjs';
import StatusBar, { METRICS } from './StatusBar.jsx';
import { sourceLabel } from '../utils/telemetry.js';
import { plotDuration } from '../utils/plotScale.js';
import SignalPlot from './SignalPlot.jsx';

const limits = [
  { value: VIBRATION_LIMITS.warning, label: `Warning ≥ ${VIBRATION_LIMITS.warning}`, kind: 'warning' },
  { value: VIBRATION_LIMITS.critical, label: `Critical > ${VIBRATION_LIMITS.critical}`, kind: 'critical' },
];

export default function VibrationChart({
  history, source, stale, channel, onSelectChannel, pinnedTime, onPinChange,
}) {
  const metric = METRICS.find(item => item.key === channel) ?? METRICS[0];
  const duration = plotDuration(history);

  return (
    <section className="surface signal-panel" aria-labelledby="signals-title">
      <header className="monitor-panel-head">
        <h2 id="signals-title">Readings</h2>
        <span>{duration ? `${duration} s · ` : ''}{history.length} {history.length === 1 ? 'sample' : 'samples'}</span>
      </header>
      <StatusBar history={history} channel={channel} onSelect={onSelectChannel} />
      <div className="telemetry-chart">
        <SignalPlot data={history} valueKey={metric.key} unit={metric.unit} digits={metric.digits} scale={metric.scale}
          ariaLabel={`${metric.label}, ${metric.unit}. ${stale ? 'Last known readings' : sourceLabel(source)}.`}
          thresholds={channel === 'vibration' ? limits : []} pinnedTime={pinnedTime} onPinChange={onPinChange} />
      </div>
    </section>
  );
}
