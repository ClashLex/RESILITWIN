import React from 'react';
import Icon from './Icon.jsx';
import InstrumentSelect from './InstrumentSelect.jsx';
import PillNav from './react-bits/PillNav.jsx';
import { ASSETS, formatTime } from '../utils/telemetry.js';
import { ASSET_VIEWS, activateWorkspaceLink } from '../utils/workspaceLocation.js';

const assetOptions = Object.entries(ASSETS).map(([value, asset]) => ({
  value, label: value, detail: `${asset.id} · ${asset.type}`, icon: 'cube',
}));

// Map PillNav onto the app's monochrome tokens (no hue) with a 48px bar so
// items keep a ~40px touch target.
const pillStyle = {
  '--pn-surface': 'var(--surface)',
  '--pn-solid': 'var(--surface)',
  '--pn-edge': 'var(--line)',
  '--pn-rim': 'var(--surface-raised)',
  '--pn-shadow': 'none',
  '--pn-blur': 'none',
  '--pn-text': 'var(--muted)',
  '--pn-strong': 'var(--text)',
  '--pn-pill': 'var(--accent)',
  '--pn-pill-ink': 'var(--accent-ink)',
  '--pn-pill-shadow': 'none',
  '--pn-dot': 'var(--text)',
  '--pn-ring': 'var(--focus-ring-outer)',
  '--pn-ring-inner': 'var(--focus-ring-inner)',
  '--pn-row-hover': 'var(--surface-raised)',
  '--pn-tile': 'var(--surface-raised)',
  '--pn-tile-rim': 'inset 0 0 0 1px var(--line)',
  '--pn-h': '48px',
  '--pn-inner': '44px',
  '--pn-pad': '2px',
  '--pn-x': '10px',
  '--pn-font': '13px'
};

export function AssetPicker({ machine, onChangeMachine, disabled }) {
  return <InstrumentSelect className="asset-select" label="Select asset" value={machine}
    onChange={onChangeMachine} options={assetOptions} disabled={disabled} />;
}

export default function AssetHeader({
  machine, view, hrefFor, onNavigate, onChangeMachine, modeBusy, latest, stale, sourceText,
}) {
  const asset = ASSETS[machine];
  const status = latest?.status?.toLowerCase();
  const isDevice = latest?.dataSource === 'device';

  return (
    <header className="asset-context">
      <nav className="asset-breadcrumb" aria-label="Breadcrumb">
        <a href={hrefFor('fleet')} onClick={event => activateWorkspaceLink(event, () => onNavigate('fleet'))}>Overview</a>
        <Icon name="chevron" size={12} /><span aria-current="location">{asset.id}</span>
      </nav>
      <div className="asset-context-main">
        <div className="asset-title">
          <h1>{machine}</h1>
          <p>{asset.type} <span aria-hidden="true">/</span> {asset.location}</p>
        </div>
        <div className="asset-context-actions">
          <AssetPicker machine={machine} onChangeMachine={onChangeMachine} disabled={modeBusy} />
        </div>
      </div>
      <div className="asset-navigation">
        <PillNav
          showLogo={false}
          className="asset-views-nav"
          ariaLabel="Asset views"
          items={ASSET_VIEWS.map(item => ({ label: item.label, href: hrefFor(item.id), route: item.id }))}
          activeHref={ASSET_VIEWS.some(item => item.id === view) ? hrefFor(view) : null}
          onItemClick={(item, _index, event) =>
            activateWorkspaceLink(event, () => onNavigate(item.route))}
          layout="split"
          size="md"
          surface="solid"
          itemStyle="bare"
          hoverEffect="fill"
          indicator="pill"
          intro={false}
          collapse="auto"
          style={pillStyle}
        />
        <div className="asset-health">
          {status && <span className={`asset-condition tone-${status}`}>
            <Icon name={status === 'normal' ? 'check' : status === 'warning' ? 'alert' : 'bolt'} size={14} />
            {stale ? 'Last known vibration' : 'Vibration'}: {status}
          </span>}
          <span className={`source-pill ${stale ? 'source-stale' : isDevice ? 'source-live' : ''}`} role="status">
            <Icon name={stale || !latest ? 'clock' : isDevice ? 'signal' : 'wave'} size={14} />{sourceText}
          </span>
          {latest && <span className="asset-sample">
            {stale ? 'Last received' : 'Last sample'} <time dateTime={latest.timestamp}>{formatTime(latest.timestamp)}</time>
          </span>}
        </div>
      </div>
    </header>
  );
}
