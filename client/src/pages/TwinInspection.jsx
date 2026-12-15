import React, { useId, useRef, useState } from 'react';
import SpotlightCard from '../components/react-bits/SpotlightCard.jsx';
import TwinView3D, { twinMetaFor } from '../components/TwinView3D.jsx';
import './twin-inspection.css';

const spotlightStyle = {
  '--spotlight-card-surface': 'var(--surface)',
  '--spotlight-card-border': 'transparent',
  '--spotlight-card-shadow': 'none',
};

const readings = [
  { field: 'vibration', label: 'Vibration', digits: 2, unit: 'mm/s' },
  { field: 'temperature', label: 'Temperature', digits: 1, unit: '°C' },
  { field: 'voltage', label: 'Voltage', digits: 1, unit: 'V' },
  { field: 'current', label: 'Current', digits: 2, unit: 'A' },
];

export default function TwinInspection({ sensorData, status, theme, machine, stale }) {
  return <Inspection key={machine} {...{ sensorData, status, theme, machine, stale }} />;
}

function Inspection({ sensorData, status, theme, machine, stale }) {
  const readingsId = useId();
  const partsId = useId();
  const stageRef = useRef(null);
  const { parts } = twinMetaFor(machine);
  const [focusPart, setFocusPart] = useState(null);

  const selectedPart = parts.find(part => part.id === focusPart) ?? null;
  const clearFocus = () => setFocusPart(null);

  return (
    <div className="twin-inspection">
      <div ref={stageRef} className="twin-inspection-stage" tabIndex={-1}
        role="region" aria-label={`${machine} inspection viewport`}>
        <TwinView3D
          sensorData={sensorData}
          status={status}
          theme={theme}
          machine={machine}
          stale={stale}
          focusPart={focusPart}
          onClearFocus={clearFocus}
          embedded
        />
      </div>
      <aside className="twin-inspection-rail" aria-label="Inspection details">
        <SpotlightCard as="section" className="twin-inspect-panel" aria-labelledby={readingsId}
          theme="light" spotlightColor="var(--text)" intensity={0.12} spotlightSize={220}
          borderGlow={0.45} flare={false} style={spotlightStyle}>
          <h2 id={readingsId}>{stale ? 'Last known readings' : 'Readings'}</h2>
          {stale && <p className="twin-inspect-state" role="status">Stale data — values are not live</p>}
          {sensorData ? (
            <dl className="twin-inspect-readings">
              {readings.map(({ field, label, digits, unit }) => (
                <div key={field}>
                  <dt>{label}</dt>
                  <dd>{Number.isFinite(sensorData[field]) ? sensorData[field].toFixed(digits) : '—'} <small>{unit}</small></dd>
                </div>
              ))}
            </dl>
          ) : <p className="twin-inspect-note">Waiting for a sample.</p>}
          <p className="twin-inspect-note">Readings describe the whole asset. Motion is illustrative; it does not locate a fault.</p>
        </SpotlightCard>

        <SpotlightCard as="section" className="twin-inspect-panel" aria-labelledby={partsId}
          theme="light" spotlightColor="var(--text)" intensity={0.12} spotlightSize={220}
          borderGlow={0.45} flare={false} style={spotlightStyle}>
          <div className="twin-inspect-panel-heading">
            <h2 id={partsId}>Parts</h2>
            <button type="button" className="twin-inspect-clear" onClick={clearFocus}
              aria-label="Clear selected part" aria-disabled={!selectedPart}>
              Clear
            </button>
          </div>
          <div className="twin-inspect-part-list" role="group" aria-label="Selectable model parts">
            {parts.map((part, index) => (
              <button
                type="button"
                key={part.id}
                className="twin-inspect-part"
                aria-pressed={focusPart === part.id}
                onClick={() => setFocusPart(current => current === part.id ? null : part.id)}
              >
                <span className="twin-inspect-part-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span>{part.label}</span>
              </button>
            ))}
          </div>
          <div className="twin-inspect-selection" aria-live="polite">
            {selectedPart ? <><strong>{selectedPart.label}</strong><p>{selectedPart.description}</p></>
              : <p>Select a part to focus the model and see what it does.</p>}
          </div>
          {selectedPart && (
            <button type="button" className="twin-inspect-clear twin-inspect-show-model" onClick={() => {
              stageRef.current.focus({ preventScroll: true });
              stageRef.current.scrollIntoView({ block: 'center', behavior: 'instant' });
            }}>Back to model</button>
          )}
        </SpotlightCard>
      </aside>
    </div>
  );
}
