import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import ActionButton from './ActionButton.jsx';
import Icon from './Icon.jsx';
import { getTimestampMs } from '../hooks/useWebSocket.js';
import { sourceLabel } from '../utils/telemetry.js';
import { eventHistoryAnchor } from '../utils/workspaceLocation.js';

const categories = [
  ['all', 'All'], ['critical', 'Critical'], ['warning', 'Warning'], ['normal', 'Normal'],
];

function displayTime(alert) {
  const time = getTimestampMs(alert);
  return Number.isFinite(time) ? new Date(time).toISOString() : String(alert?.timestamp ?? 'Time unavailable');
}

function downloadCSV(alerts) {
  const rows = [['timestamp', 'severity', 'source', 'message'], ...alerts.map(event => [
    event.timestamp, event.severity, sourceLabel(event.dataSource), event.message,
  ])];
  const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `resilitwin-events-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function FullAlertLog({ allAlerts, focusEvents, focusEventId, canInspect, onInspectEvent, selectedId }) {
  const exportHintId = useId();
  const sectionRef = useRef(null);
  const linkedRef = useRef(null);
  const visited = useRef(null);
  const [filter, setFilter] = useState('all');
  const newestFirst = useMemo(() => {
    let ordered = true;
    for (let i = 1; i < allAlerts.length; i++) {
      if (getTimestampMs(allAlerts[i - 1]) < getTimestampMs(allAlerts[i])) {
        ordered = false;
        break;
      }
    }
    return ordered ? allAlerts : [...allAlerts].sort((a, b) => getTimestampMs(b) - getTimestampMs(a));
  }, [allAlerts]);
  const filtered = useMemo(
    () => (filter === 'all' ? newestFirst : newestFirst.filter(alert => alert.severity.toLowerCase() === filter)),
    [newestFirst, filter],
  );
  const hasLinkedEvent = useMemo(
    () => Boolean(focusEventId && newestFirst.some(alert => alert.id === focusEventId)),
    [focusEventId, newestFirst],
  );

  useEffect(() => {
    if (!focusEvents) {
      visited.current = null;
      return;
    }
    const targetKey = hasLinkedEvent ? focusEventId : eventHistoryAnchor;
    if (visited.current === targetKey) return;
    const frame = window.requestAnimationFrame(() => {
      const target = (hasLinkedEvent && linkedRef.current) || sectionRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
      visited.current = targetKey;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusEvents, focusEventId, hasLinkedEvent]);

  return (
    <section id={eventHistoryAnchor} ref={sectionRef} tabIndex={-1} className="an-panel an-alert-log" aria-labelledby="an-alert-title">
      <header className="an-panel-heading an-alert-heading">
        <div className="an-event-heading-copy">
          <h2 id="an-alert-title">Vibration events</h2>
          <span>{allAlerts.length} retained · newest first</span>
        </div>
        <ActionButton className="button" onClick={() => downloadCSV(filtered)} disabled={!filtered.length} aria-describedby={exportHintId}>
          <Icon name="download" size={16} /> Export CSV
        </ActionButton>
        <span id={exportHintId} className="visually-hidden">Exports the currently filtered vibration events as a CSV file</span>
      </header>
      {focusEvents && focusEventId && !hasLinkedEvent && (
        <p className="an-event-status" role="status">The linked event is outside the retained event history.</p>
      )}
      <div className="an-alert-toolbar" role="group" aria-label="Filter events">
        {categories.map(([value, label]) => (
          <ActionButton key={value} className="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</ActionButton>
        ))}
      </div>
      {filtered.length ? (
        <ol className="an-event-list">
          {filtered.map(alert => {
            const severity = alert.severity.toLowerCase();
            const linked = focusEventId === alert.id;
            return (
              <li key={alert.id} ref={linked ? linkedRef : undefined} tabIndex={linked ? -1 : undefined}
                className="an-event-row" data-selected={selectedId === alert.id || undefined}>
                <div className="an-event-summary">
                  <strong>{alert.message}</strong>
                  <span className="an-event-source">Source: {sourceLabel(alert.dataSource)}</span>
                </div>
                <div className="an-event-details">
                  <time dateTime={alert.timestamp}>{displayTime(alert)}</time>
                  <span className={`an-event-severity tone-${severity}`}>Severity: {severity}</span>
                </div>
                {canInspect(alert) ? (
                  <ActionButton className="button an-event-inspect" onClick={() => onInspectEvent(alert)}>Inspect sample</ActionButton>
                ) : <small className="an-event-unlinked">No matching sample in this trace</small>}
              </li>
            );
          })}
        </ol>
      ) : <p className="an-event-status">{allAlerts.length ? 'No events match this filter.' : 'No vibration events in the retained history.'}</p>}
    </section>
  );
}
