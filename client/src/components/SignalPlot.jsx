import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import ActionButton from './ActionButton.jsx';
import { plotRange } from '../utils/plotScale.js';
import './signal-plot.css';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const timeLabel = value => new Date(value).toLocaleTimeString('en-GB', { hour12: false });
const tickCount = 4;

function readPoints(data, key) {
  return data.flatMap((row) => {
    const time = Date.parse(row.timestamp);
    const value = row[key];
    return Number.isFinite(time) && Number.isFinite(value) ? [{ time, value }] : [];
  }).sort((a, b) => a.time - b.time);
}

function verticalRange(points, thresholds) {
  if (!points.length) return [0, 1];
  const values = [...points.map(point => point.value), ...thresholds.map(item => item.value)];
  if (thresholds.length) values.push(0);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const room = Math.max(hi - lo, 1) * .12;
  return [thresholds.length && lo === 0 ? 0 : lo - room, hi + room];
}

export default function SignalPlot({
  data = [], valueKey, unit = '', digits = 2, scale, color = 'var(--accent)', thresholds = [], mode = 'area',
  ariaLabel, className = '', pinnedTime: externalPin, onPinChange,
}) {
  const uid = useId();
  const plotRef = useRef(null);
  const svgRef = useRef(null);
  const [size, setSize] = useState({ width: 640, height: 205 });
  const [hoverTime, setHoverTime] = useState(null);
  const [localPin, setLocalPin] = useState(null);
  const [inspected, setInspected] = useState(false);
  const pinnedTime = onPinChange ? externalPin ?? null : localPin;
  const setPin = onPinChange ?? setLocalPin;
  const points = useMemo(() => readPoints(data, valueKey), [data, valueKey]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
      }
    });
    observer.observe(plotRef.current);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const left = Math.min(48, width / 4);
  const right = Math.max(left + 1, width - 12);
  const top = 14;
  const bottom = Math.max(top + 1, height - 26);
  const first = points[0]?.time ?? 0;
  const last = points.at(-1)?.time ?? first;
  const [low, high] = scale ? plotRange(points.map(point => point.value), scale) : verticalRange(points, thresholds);
  const x = time => first === last ? (left + right) / 2 : left + (time - first) * (right - left) / (last - first);
  const y = value => bottom - (value - low) * (bottom - top) / (high - low);
  const line = points.map(point => `${x(point.time)},${y(point.value)}`).join(' ');
  const area = `${left},${bottom} ${line} ${right},${bottom}`;
  const pinned = points.findLast(point => point.time === pinnedTime);
  const hovered = points.findLast(point => point.time === hoverTime);
  const selected = hovered ?? pinned;
  const timeCount = first === last ? 1 : width < 385 ? 3 : 4;

  function nearestTime(clientX) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect?.width || !points.length) return null;
    const position = (clientX - rect.left) * width / rect.width;
    let closest = points[0];
    for (const point of points) {
      if (Math.abs(x(point.time) - position) < Math.abs(x(closest.time) - position)) closest = point;
    }
    return closest.time;
  }

  function onKeyDown(event) {
    const { key } = event;
    const forward = key === 'ArrowRight' || key === 'ArrowUp';
    const back = key === 'ArrowLeft' || key === 'ArrowDown';
    if (!forward && !back && key !== 'Home' && key !== 'End' && key !== 'Escape') return;
    event.preventDefault();
    setInspected(true);
    setHoverTime(null);
    if (key === 'Escape') {
      setPin(null);
      return;
    }
    const times = [...new Set(points.map(point => point.time))];
    const current = pinned ? times.indexOf(pinned.time) : forward ? -1 : times.length;
    const index = key === 'Home' ? 0 : key === 'End' ? times.length - 1
      : clamp(current + (forward ? 1 : -1), 0, times.length - 1);
    setPin(times[index]);
  }

  return (
    <div className={`sp-root ${className}`} data-inspected={inspected || pinnedTime !== null || undefined}>
      <div className="sp-canvas" ref={plotRef}>
        {points.length ? (
          <svg ref={svgRef} className="sp-svg" viewBox={`0 0 ${width} ${height}`}
            role="group" aria-label={ariaLabel} aria-describedby={`${uid}-help`}
            tabIndex={0} onKeyDown={onKeyDown}
            onPointerMove={event => {
              if (event.pointerType !== 'touch') {
                setInspected(true);
                setHoverTime(nearestTime(event.clientX));
              }
            }}
            onPointerLeave={() => setHoverTime(null)}
            onClick={event => {
              setInspected(true);
              const time = nearestTime(event.clientX);
              setPin(pinnedTime === time ? null : time);
            }}>
            <defs>
              <linearGradient id={`${uid}-fill`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity=".22" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <g aria-hidden="true">
              {thresholds.map((threshold, i) => {
                const end = thresholds[i + 1]?.value ?? high;
                return <rect key={threshold.value} className={`sp-zone ${threshold.kind}`}
                  x={left} y={y(end)} width={right - left} height={y(threshold.value) - y(end)} />;
              })}
              {Array.from({ length: tickCount + 1 }, (_, i) => {
                const value = low + (high - low) * i / tickCount;
                const position = y(value);
                return <g key={i}>
                  <line className="sp-grid" x1={left} x2={right} y1={position} y2={position} />
                  <text className="sp-axis" x={left - 7} y={position + 3} textAnchor="end">{value.toFixed(Math.min(digits, 2))}</text>
                </g>;
              })}
              {mode === 'area' && first !== last && <polygon points={area} fill={`url(#${uid}-fill)`} />}
              {thresholds.map(item => (
                <g key={item.value}>
                  <line className={`sp-threshold ${item.kind}`} x1={left} x2={right} y1={y(item.value)} y2={y(item.value)} />
                  <text className={`sp-threshold-label ${item.kind}`} x={right - 2} y={y(item.value) - 4} textAnchor="end">{item.label}</text>
                </g>
              ))}
              {Array.from({ length: timeCount }, (_, i) => {
                const time = first + (last - first) * i / Math.max(1, timeCount - 1);
                const anchor = timeCount === 1 ? 'middle' : i === 0 ? 'start' : i === timeCount - 1 ? 'end' : 'middle';
                return <text key={i} className="sp-axis sp-time" x={x(time)} y={height - 7} textAnchor={anchor}>{timeLabel(time)}</text>;
              })}
              {points.length > 1 ? <polyline className="sp-line" points={line} stroke={color} /> : (
                <circle className="sp-point" cx={x(first)} cy={y(points[0].value)} r="4" fill={color} />
              )}
              {selected && <>
                <line className="sp-cursor" x1={x(selected.time)} x2={x(selected.time)} y1={top} y2={bottom} />
                <circle className="sp-focus-dot" cx={x(selected.time)} cy={y(selected.value)} r="5" fill={color} />
              </>}
            </g>
          </svg>
        ) : <div className="sp-empty">Waiting for sensor history</div>}
      </div>
      <div className="sp-inspector" hidden={!inspected && pinnedTime === null}>
        {selected
          ? <><span>{hovered ? 'Sample' : 'Pinned'} · {timeLabel(selected.time)}</span><strong>{selected.value.toFixed(digits)} {unit}</strong></>
          : <span>{pinnedTime !== null ? 'Pinned sample has left the displayed window.' : 'Select a point to inspect it.'}</span>}
        {pinnedTime !== null && <ActionButton onClick={() => {
          setPin(null);
          svgRef.current?.focus({ preventScroll: true });
        }}>Clear pin</ActionButton>}
      </div>
      <p id={`${uid}-help`} className="visually-hidden">Use arrows, Home, or End to pin a sample; Escape clears the pin.</p>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {pinned ? `Pinned ${timeLabel(pinned.time)}, ${pinned.value.toFixed(digits)} ${unit}` : ''}
      </p>
    </div>
  );
}
