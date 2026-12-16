import React, { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import InstrumentSlider from './InstrumentSlider.jsx';
import EquipmentDrawing from './EquipmentDrawing.jsx';
import { twinMetaFor } from './twin/machines.js';
import { createEquipmentViewport, DEFAULT_ZOOM, ORBIT_STEP } from './twin/viewport.js';
import './twin.css';

export { twinMetaFor } from './twin/machines.js';

const format = (value, digits) => Number.isFinite(value) ? value.toFixed(digits) : '—';
const motionQuery = '(prefers-reduced-motion: reduce)';
const ZOOM_INCREMENT = 10;
const statusCaptions = {
  NORMAL: 'Overall vibration within limits',
  WARNING: 'Overall vibration elevated — monitor',
  CRITICAL: 'Overall vibration critical — attend promptly',
};
const readouts = [
  ['vibration', 'VIBRATION', 2, 'mm/s', 10],
  ['temperature', 'TEMPERATURE', 1, '°C', 100],
  ['rul', 'LIFE INDEX', 0, '/ 100', 100],
];

function FallbackCard({ machine, sensorData, stale, onRetry, retryRef }) {
  const meta = twinMetaFor(machine);
  return (
    <div className="rt3d-fallback">
      <div className="rt3d-panel rt3d-fallback-card">
        <div className="rt3d-fallback-icon"><Icon name="alert" size={26} /></div>
        <div className="rt3d-fallback-title" role="status">3D VIEWPORT UNAVAILABLE</div>
        <p className="rt3d-fallback-text">
          The browser could not render the {machine} model. {stale
            ? 'The readings below are last known values.'
            : 'Telemetry remains available below.'}
        </p>
        <figure className="rt3d-schematic">
          <EquipmentDrawing machine={machine} />
          <figcaption className="rt3d-schematic-note">Static inspection schematic for orientation.</figcaption>
        </figure>
        <div className="rt3d-fallback-inspection">
          <div><span>ASSET</span><strong>{meta.code}</strong></div>
          <div><span>MODEL</span><strong>{meta.kind}</strong></div>
          <div><span>LOCATION</span><strong>{meta.location || '—'}</strong></div>
          <div className="rt3d-fallback-parts"><span>INSPECTION POINTS</span><strong>{meta.components.join(' · ')}</strong></div>
        </div>
        <div className="rt3d-fallback-readings">
          {stale && <span>LAST KNOWN READINGS</span>}
          {readouts.map(([field, label, digits, unit]) => (
            <span key={field}>{label} <strong>{format(sensorData?.[field], digits)} {unit}</strong></span>
          ))}
        </div>
        <button ref={retryRef} type="button" className="rt3d-retry-btn" onClick={onRetry}>Retry 3D viewport</button>
      </div>
    </div>
  );
}

function StandaloneDetails({ machine, meta, sensorData, status, callouts, stale }) {
  return (
    <>
      <div className="rt3d-topbar">
        <div>
          <div className="rt3d-eyebrow">RESILITWIN · EQUIPMENT CONSOLE</div>
          <div className="rt3d-machine-name">{machine}</div>
          <div className="rt3d-machine-sub">UNIT {meta.code} — {meta.kind.toUpperCase()}</div>
        </div>
        <div className="rt3d-panel rt3d-condition">
          <span className="rt3d-lamp" aria-hidden="true" />
          <div>
            <div className="rt3d-condition-label">CONDITION</div>
            <div className="rt3d-condition-value">{sensorData ? `${stale ? 'LAST KNOWN · ' : ''}${status}` : 'AWAITING DATA'}</div>
            <div className="rt3d-condition-caption">{stale ? 'New telemetry is unavailable' : sensorData ? statusCaptions[status] : 'No telemetry has arrived yet'}</div>
          </div>
        </div>
      </div>
      {callouts && (
        <>
          <div className="rt3d-panel rt3d-readouts">
            <div className="rt3d-panel-title">{stale ? 'LAST KNOWN TELEMETRY' : 'TELEMETRY'}</div>
            {readouts.map(([field, label, digits, unit, max]) => {
              const value = sensorData?.[field];
              const fill = Number.isFinite(value) ? Math.min(100, Math.max(0, value / max * 100)) : 0;
              return (
                <div className="rt3d-readout" key={field}>
                  <div className="rt3d-readout-head">
                    <span className="rt3d-readout-name">{label}</span>
                    <span className="rt3d-readout-value">{format(value, digits)} <span className="rt3d-readout-unit">{unit}</span></span>
                  </div>
                  <div className="rt3d-meter"><div className="rt3d-meter-fill" style={{ width: `${fill}%` }} /></div>
                  <div className="rt3d-meter-ticks">{field === 'vibration'
                    ? <><span>0</span><span>WARN ≥ 4</span><span>CRIT &gt; 7</span></>
                    : <><span>0</span><span>{field === 'rul' ? 'HEURISTIC SCORE' : '100 °C FS'}</span></>}
                  </div>
                </div>
              );
            })}
            <p className="rt3d-readout-note">Condition reflects overall measured vibration. It does not locate a fault to a component.</p>
          </div>
          <div className="rt3d-panel rt3d-components">
            <div className="rt3d-panel-title">COMPONENTS</div>
            {meta.parts.map(({ id, label }, index) => (
              <div className="rt3d-component-row" key={id}>
                <span className="rt3d-component-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="rt3d-component-name">{label}</span>
                <span className="rt3d-component-dot" aria-hidden="true" />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function ViewTool({ icon, label, ...props }) {
  return (
    <button type="button" className="rt3d-tool" {...props}>
      <Icon name={icon} size={15} />
      <span>{label}</span>
    </button>
  );
}

const orbitActions = [
  { label: 'Orbit left', deltaTheta: ORBIT_STEP, deltaPhi: 0, iconClass: 'rt3d-orbit-icon-left' },
  { label: 'Orbit right', deltaTheta: -ORBIT_STEP, deltaPhi: 0, iconClass: 'rt3d-orbit-icon-right' },
  { label: 'Tilt up', deltaTheta: 0, deltaPhi: -ORBIT_STEP, iconClass: 'rt3d-orbit-icon-up' },
  { label: 'Tilt down', deltaTheta: 0, deltaPhi: ORBIT_STEP, iconClass: 'rt3d-orbit-icon-down' },
];

function OrbitControls({ onOrbit, disabled }) {
  return (
    <div className="rt3d-orbit-control" role="group" aria-label="Camera orbit">
      {orbitActions.map(({ label, deltaTheta, deltaPhi, iconClass }) => (
        <button key={label} type="button" className="rt3d-orbit-step" aria-label={label} title={label}
          disabled={disabled} onClick={() => onOrbit(deltaTheta, deltaPhi)}>
          <Icon name="chevron" size={17} className={iconClass} />
        </button>
      ))}
    </div>
  );
}

function ZoomControls({ zoom, onZoom, disabled }) {
  return (
    <div className="rt3d-zoom-control" role="group" aria-label="Camera zoom">
      <button type="button" className="rt3d-zoom-step" aria-label="Zoom out" disabled={disabled}
        aria-disabled={zoom === 0 || undefined} onClick={() => { if (zoom > 0) onZoom(zoom - ZOOM_INCREMENT); }}>
        <Icon name="zoomOut" size={17} />
      </button>
      <InstrumentSlider label="Zoom" value={zoom} min={0} max={100} step={1}
        onChange={onZoom} formatValue={value => `${value}%`} disabled={disabled} />
      <button type="button" className="rt3d-zoom-step" aria-label="Zoom in" disabled={disabled}
        aria-disabled={zoom === 100 || undefined} onClick={() => { if (zoom < 100) onZoom(zoom + ZOOM_INCREMENT); }}>
        <Icon name="zoomIn" size={17} />
      </button>
    </div>
  );
}

function TwinView3DInner({
  sensorData, status, theme = 'dark', machine = 'Motor MK7', stale = false,
  embedded = false, focusPart = null, onClearFocus,
}) {
  const rootRef = useRef(null);
  const mountRef = useRef(null);
  const retryRef = useRef(null);
  const restoreFocus = useRef(false);
  const viewportRef = useRef(null);
  const settingsRef = useRef(null);
  const hintId = useId();
  const noteId = useId();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [running, setRunning] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches);
  const [wireframe, setWireframe] = useState(false);
  const [callouts, setCallouts] = useState(true);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const statusKey = Object.hasOwn(statusCaptions, status) ? status : 'NORMAL';
  const vibration = Number.isFinite(sensorData?.vibration) ? sensorData.vibration : 0;
  const noCurrentSample = stale || !sensorData;
  const meta = twinMetaFor(machine);

  useEffect(() => {
    const media = window.matchMedia(motionQuery);
    const apply = () => {
      setReducedMotion(media.matches);
      if (media.matches) setAutoOrbit(false);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (focusPart) setAutoOrbit(false);
  }, [focusPart]);

  useEffect(() => {
    settingsRef.current = { theme, status: statusKey, stale: noCurrentSample, vibration, running, autoOrbit, reducedMotion, wireframe, callouts, focusPart };
    viewportRef.current?.update(settingsRef.current);
  }, [theme, statusKey, noCurrentSample, vibration, running, autoOrbit, reducedMotion, wireframe, callouts, focusPart]);

  useEffect(() => {
    if (failed) return;
    let viewport;
    setZoom(DEFAULT_ZOOM);
    try {
      viewport = createEquipmentViewport(mountRef.current, meta, settingsRef.current, {
        onZoom: setZoom,
        onReady: () => setLoaded(true),
        onFailure: () => {
          restoreFocus.current = rootRef.current?.contains(document.activeElement);
          setLoaded(false);
          setFailed(true);
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    viewportRef.current = viewport;
    return () => {
      viewportRef.current = null;
      viewport.dispose();
    };
  }, [failed, meta]);

  useEffect(() => {
    if (!restoreFocus.current) return;
    if (failed) retryRef.current?.focus({ preventScroll: true });
    else if (loaded) {
      mountRef.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [failed, loaded]);

  const retry = () => {
    restoreFocus.current = true;
    setFailed(false);
  };
  const reset = () => {
    onClearFocus?.();
    viewportRef.current?.reset();
  };
  const controlNote = reducedMotion ? 'Shaft motion is off with reduced motion. Auto-orbit is optional.' : '';

  return (
    <div ref={rootRef} className={`rt3d-root rt3d-status-${statusKey.toLowerCase()}${stale ? ' rt3d-stale' : ''}${embedded ? ' rt3d-embedded' : ''}`} data-theme={theme}>
      <div
        ref={mountRef}
        className="rt3d-stage"
        tabIndex={failed || !loaded ? -1 : 0}
        role="application"
        aria-roledescription="3D model viewer"
        aria-hidden={failed || !loaded ? true : undefined}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Plus = -"
        aria-label={`${machine} 3D model`}
        aria-describedby={loaded ? hintId : undefined}
        onKeyDown={event => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          if (viewportRef.current?.handleKey(event.key)) event.preventDefault();
        }}
        onFocus={() => viewportRef.current?.interact()}
      />
      <div className="rt3d-vignette" aria-hidden="true" />

      {failed ? (
        <FallbackCard machine={machine} sensorData={sensorData} stale={stale} onRetry={retry} retryRef={retryRef} />
      ) : (
        <>
          {!embedded && <StandaloneDetails {...{ machine, meta, sensorData, status: statusKey, callouts, stale }} />}
          <div className="rt3d-bottombar">
            <div className="rt3d-hud-main">
              <ZoomControls zoom={zoom} onZoom={value => viewportRef.current?.setZoom(value)} disabled={!loaded} />
              <OrbitControls onOrbit={(deltaTheta, deltaPhi) => viewportRef.current?.stepOrbit(deltaTheta, deltaPhi)} disabled={!loaded} />
              <div className="rt3d-toolbar" role="group" aria-label="3D view controls">
                <ViewTool icon="play" label="Motion" aria-pressed={running && !reducedMotion} disabled={!loaded || reducedMotion}
                  aria-describedby={reducedMotion ? noteId : undefined} title="Toggle illustrative shaft and vibration motion"
                  onClick={() => setRunning(value => !value)} />
                <ViewTool icon="orbit" label="Auto-orbit" aria-pressed={autoOrbit} disabled={!loaded}
                  title="Orbit the current view. Pauses briefly when you move the camera."
                  onClick={() => setAutoOrbit(value => !value)} />
                <ViewTool icon="layers" label="Wireframe" aria-pressed={wireframe} disabled={!loaded} onClick={() => setWireframe(value => !value)} />
                <ViewTool icon="callout" label="Labels" aria-pressed={callouts} disabled={!loaded} onClick={() => setCallouts(value => !value)} />
                <ViewTool icon="reset" label="Reset view" disabled={!loaded} title="Reset the camera and clear the selected part" onClick={reset} />
              </div>
            </div>
            <div className="rt3d-hud-footer">
              <p id={hintId} className="rt3d-hint">
                <span className="rt3d-pointer-hint">Drag to orbit. Click the model to enable wheel zoom.</span>
                <span className="rt3d-touch-hint">Swipe sideways to orbit. Pinch to zoom.</span>
                {' '}
                <span>On the model, use the arrow keys to orbit and plus or minus to zoom.</span>
              </p>
              {controlNote && <p id={noteId} className="rt3d-hud-note">{controlNote}</p>}
              {!embedded && (
                <div className="rt3d-legend" aria-hidden="true">
                  <span className="rt3d-legend-item"><span className="rt3d-legend-dot rt3d-legend-dot-ok" />Normal</span>
                  <span className="rt3d-legend-item"><span className="rt3d-legend-dot rt3d-legend-dot-warning" />Warning</span>
                  <span className="rt3d-legend-item"><span className="rt3d-legend-dot rt3d-legend-dot-critical" />Critical</span>
                </div>
              )}
            </div>
          </div>
          {!loaded && (
            <div className="rt3d-loading" role="status">
              <Icon name="reload" size={30} className="rt3d-spinner" />
              <div className="rt3d-loading-title">INITIALISING VIEWPORT</div>
              <div className="rt3d-loading-sub">Building {machine} model…</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function TwinView3D({ machine = 'Motor MK7', ...props }) {
  return <TwinView3DInner key={machine} machine={machine} {...props} />;
}
