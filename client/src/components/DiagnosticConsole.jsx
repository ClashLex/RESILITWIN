import React, { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import ActionButton from './ActionButton.jsx';
import InstrumentSelect from './InstrumentSelect.jsx';
import InstrumentDisclosure from './InstrumentDisclosure.jsx';
import { formatTime, sourceLabel } from '../utils/telemetry.js';

const severityOptions = [
  { value: 'all', label: 'All severities', icon: 'layers' },
  { value: 'NORMAL', label: 'Normal', icon: 'shield' },
  { value: 'WARNING', label: 'Warning', icon: 'alert' },
  { value: 'CRITICAL', label: 'Critical', icon: 'bolt' },
  { value: 'CHECK', label: 'Check', icon: 'signal' },
];

export default function DiagnosticConsole({ latest, machine, connected }) {
  const [logs, setLogs] = useState([]);
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');

  useEffect(() => {
    if (paused || !latest) return;
    const id = `${latest.dataSource}:${latest.timestamp}`;
    const entry = {
      id,
      timestamp: latest.timestamp,
      status: latest.status,
      source: sourceLabel(latest.dataSource),
      text: `Vibration ${latest.vibration.toFixed(2)} mm/s · Temperature ${latest.temperature.toFixed(1)} °C`,
    };
    setLogs(previous => previous[0]?.id === id ? previous : [entry, ...previous].slice(0, 200));
  }, [latest, paused]);

  function exportLogs() {
    const text = logs.map(row => `[${row.timestamp}] [${row.status}] [${row.source}] ${row.text}`).join('\n');
    const href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = href;
    link.download = `resilitwin-${machine.replace(/\s+/g, '-').toLowerCase()}.log`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  function recordDiagnostics() {
    const timestamp = new Date().toISOString();
    const entry = {
      id: `check:${timestamp}`, timestamp, status: 'CHECK', source: 'Console',
      text: `Link ${connected ? 'connected' : 'unavailable'} · ${latest ? `${sourceLabel(latest.dataSource)} sample received at ${formatTime(latest.timestamp)}` : 'no telemetry received'}`,
    };
    setLogs(previous => [entry, ...previous].slice(0, 200));
  }

  const visible = logs.filter(row => (severity === 'all' || row.status === severity)
    && `${row.text} ${row.source}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <InstrumentDisclosure title="Diagnostics console" className="console-panel" icon="terminal" meta={`${logs.length} entries`}>
      <div className="console-toolbar">
        <div className="instrument-field console-field">
          <Icon name="search" size={17} />
          <input type="search" aria-label="Search diagnostics" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search diagnostics" />
          {query && <ActionButton className="button button-icon" aria-label="Clear search" onClick={() => setQuery('')}><Icon name="close" size={16} /></ActionButton>}
        </div>
        <InstrumentSelect className="console-filter" label="Filter severity" value={severity} options={severityOptions} onChange={setSeverity} />
        <ActionButton className="button" onClick={recordDiagnostics}><Icon name="signal" size={16} />Check connection</ActionButton>
        <ActionButton className="button button-icon" aria-label={paused ? 'Resume log' : 'Pause log'} onClick={() => setPaused(value => !value)}>
          <Icon name={paused ? 'play' : 'pause'} size={16} />
        </ActionButton>
        <ActionButton className="button button-icon" aria-label="Export diagnostics" disabled={!logs.length} onClick={exportLogs}><Icon name="download" size={16} /></ActionButton>
        <ActionButton className="button button-icon" aria-label="Clear diagnostics" disabled={!logs.length} onClick={() => setLogs([])}><Icon name="trash" size={16} /></ActionButton>
      </div>
      {visible.length ? (
        <ul className="console-rows" tabIndex={0} aria-label="Diagnostic entries">
          {visible.map(row => <li key={row.id}>
            <time dateTime={row.timestamp}>{formatTime(row.timestamp)}</time>
            <span className={`console-severity tone-${row.status.toLowerCase()}`}>
              <Icon name={severityOptions.find(option => option.value === row.status)?.icon ?? 'info'} size={12} />{row.status}
            </span>
            <span>{row.text} <small>· {row.source}</small></span>
          </li>)}
        </ul>
      ) : <p className="console-empty">No matching diagnostic entries.</p>}
    </InstrumentDisclosure>
  );
}
