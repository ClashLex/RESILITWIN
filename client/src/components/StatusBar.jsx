import React, { useId, useRef } from 'react';
import { vibrationStatus } from '../../../shared/simulation.mjs';

export const METRICS = [
  { key: 'vibration', label: 'Vibration', unit: 'mm/s', digits: 2, scale: [0, 10, 5] },
  { key: 'temperature', label: 'Temperature', unit: '°C', digits: 1, scale: [0, 100, 25] },
  { key: 'voltage', label: 'Voltage', unit: 'V', digits: 1, scale: [200, 250, 25] },
  { key: 'current', label: 'Current', unit: 'A', digits: 2, scale: [0, 20, 10] },
];

function sampleChange(value, previous, digits) {
  if (!Number.isFinite(value) || !Number.isFinite(previous)) return 'No prior sample';
  const change = Number((value - previous).toFixed(digits));
  if (change === 0) return 'No change';
  return `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(digits)} vs prior`;
}

export default function StatusBar({ history, channel, onSelect }) {
  const id = useId();
  const buttonsRef = useRef([]);
  const current = history.at(-1);
  const previous = history.at(-2);

  function onTileKeyDown(event, index) {
    const last = METRICS.length - 1;
    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index === 0 ? last : index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = last;
    else return;
    event.preventDefault();
    onSelect(METRICS[nextIndex].key);
    buttonsRef.current[nextIndex]?.focus({ preventScroll: true });
  }

  return (
    <div className="sensor-strip" role="group" aria-label="Select a sensor to plot">
      {METRICS.map((metric, index) => {
        const value = current?.[metric.key];
        const hasReading = Number.isFinite(value);
        const status = metric.key === 'vibration' && hasReading ? vibrationStatus(value).toLowerCase() : '';
        const change = sampleChange(value, previous?.[metric.key], metric.digits);
        return (
          <button key={metric.key} type="button" ref={element => { buttonsRef.current[index] = element; }}
            aria-pressed={channel === metric.key} aria-label={metric.label}
            aria-describedby={`${id}-${metric.key}`} onClick={() => onSelect(metric.key)}
            onKeyDown={event => onTileKeyDown(event, index)}>
            <span className="sensor-strip-label">{metric.label}</span>
            <span id={`${id}-${metric.key}`}>
              <span className={`sensor-strip-reading ${status ? `tone-${status}` : ''}`}>
                <strong>{hasReading ? value.toFixed(metric.digits) : '—'}</strong> <small>{metric.unit}</small>
              </span>
              <span className="sensor-strip-meta">{change}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
