import React, { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { ASSETS, formatTime, sourceLabel } from '../utils/telemetry.js';
import { activateWorkspaceLink } from '../utils/workspaceLocation.js';
import { useWebSocket } from '../hooks/useWebSocket.js';
import FleetInventory from './FleetInventory.jsx';
import FleetHeroArtwork from './FleetHeroArtwork.jsx';
import './fleet.css';

const FEATURED_ASSET = 'Motor MK7';
const INVENTORY_ID = 'fleet-inventory';
const INVENTORY_HASH = `#${INVENTORY_ID}`;
const assets = Object.entries(ASSETS);

function revealInventory(inventory) {
  inventory?.scrollIntoView({ block: 'start' });
  inventory?.focus({ preventScroll: true });
}

function FleetFeed({ machine, onState }) {
  const feed = useWebSocket(machine);
  const callback = useRef(onState);
  callback.current = onState;
  const { latest, initializing, stale, isDemoMode } = feed;

  useEffect(() => {
    callback.current(machine, {
      latest, initializing, stale, isDemoMode,
    });
  }, [machine, latest, initializing, stale, isDemoMode]);
  return null;
}

function assetState(feed) {
  if (!feed || feed.initializing) return { label: 'Loading readings', detail: 'Connecting to telemetry', kind: 'loading' };
  if (!feed.latest) return { label: 'Waiting for readings', detail: 'No sample received yet', kind: 'waiting' };
  if (feed.stale) return { label: 'Last known · stale', detail: `Last source: ${sourceLabel(feed.latest.dataSource).toLowerCase()}`, kind: 'stale' };
  if (feed.latest.dataSource === 'device-demo') return { label: 'Device demo', detail: 'Prototype sample stream', kind: 'demo' };
  if (feed.latest.dataSource === 'device') return { label: 'Live device', detail: 'Current device sample', kind: 'live' };
  if (feed.isDemoMode) return { label: 'Local simulation', detail: 'Browser generated sample', kind: 'simulation' };
  return { label: sourceLabel(feed.latest.dataSource), detail: 'Current server sample', kind: 'simulation' };
}

function FleetSummary({ items }) {
  const current = items.filter(({ sample, stale, state }) => sample && !stale && state.kind !== 'loading');
  const elevated = current.filter(({ sample }) => sample.status !== 'NORMAL');
  const critical = elevated.filter(({ sample }) => sample.status === 'CRITICAL').length;
  const metrics = [
    { label: 'Monitored assets', value: items.length, icon: 'layers' },
    { label: 'Elevated vibration', value: current.length ? elevated.length : '—', icon: 'alert', detail: critical ? `${critical} critical` : null, elevated: elevated.length > 0 },
    { label: 'No current reading', value: items.length - current.length, icon: 'clock' },
  ];
  return (
    <dl className="fleet-summary" aria-label="Asset summary">
      {metrics.map(({ label, value, detail, icon, elevated }) => (
        <div className="fleet-metric" data-elevated={elevated || undefined} key={label}>
          <dt><Icon name={icon} size={15} />{label}</dt>
          <dd><strong>{value}</strong>{detail && <span>{detail}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

function FeaturedTwin({ item, href, onOpenAsset }) {
  const [artworkFallback, setArtworkFallback] = useState(false);
  const { machine, asset, state, sample, stale } = item;
  const hasReading = Number.isFinite(sample?.vibration);
  const readingLabel = stale ? 'Last known vibration' : sample ? `Vibration · ${sample.status.toLowerCase()}` : 'Vibration';
  return (
    <section className="fleet-preview" aria-labelledby="fleet-preview-title">
      <div className="fleet-preview-stage" aria-hidden="true">
        <span className="fleet-preview-tag">{artworkFallback ? 'Motor illustration' : '3D model preview'}</span>
        {artworkFallback ? <FleetHeroArtwork className="fleet-preview-artwork" /> : (
          <img src="/fleet-motor-mk7.webp" alt="" width="1200" height="760" fetchPriority="high"
            onError={() => setArtworkFallback(true)} />
        )}
      </div>
      <div className="fleet-preview-details">
        <div className="fleet-preview-identity">
          <span className="fleet-preview-code">{asset.id}</span>
          <h2 id="fleet-preview-title">{machine}</h2>
        </div>
        <div className="fleet-preview-reading">
          <span className="fleet-preview-code">{readingLabel}</span>
          {hasReading ? (
            <p><strong>{sample.vibration.toFixed(2)}</strong> <small>mm/s</small></p>
          ) : <p>—</p>}
          <span className="fleet-preview-source">
            {state.label}{sample && (
              <span className="fleet-preview-time"> · <time dateTime={sample.timestamp}>{formatTime(sample.timestamp)}</time></span>
            )}
          </span>
        </div>
        <a className="fleet-preview-link" href={href} aria-label={`Inspect twin for ${machine}`}
          onClick={event => { if (onOpenAsset) activateWorkspaceLink(event, () => onOpenAsset(machine, 'twin')); }}>
          Inspect twin <Icon name="arrow" size={16} />
        </a>
      </div>
    </section>
  );
}

export default function FleetPage({ hrefForAsset, onOpenAsset, liveMode = null }) {
  const [feeds, setFeeds] = useState({});
  const inventoryRef = useRef(null);

  useEffect(() => {
    function showBookmarkedInventory() {
      if (window.location.hash === INVENTORY_HASH) revealInventory(inventoryRef.current);
    }
    showBookmarkedInventory();
    window.addEventListener('hashchange', showBookmarkedInventory);
    return () => window.removeEventListener('hashchange', showBookmarkedInventory);
  }, []);

  function report(machine, next) {
    setFeeds(current => {
      const previous = current[machine];
      if (previous && previous.latest === next.latest && previous.initializing === next.initializing &&
        previous.stale === next.stale && previous.isDemoMode === next.isDemoMode) return current;
      return { ...current, [machine]: next };
    });
  }

  const items = assets.map(([machine, asset]) => {
    const feed = feeds[machine];
    return {
      machine,
      asset,
      state: assetState(feed),
      sample: feed?.latest,
      stale: Boolean(feed?.stale),
      href: hrefForAsset?.(machine) ?? `?asset=${encodeURIComponent(machine)}`,
    };
  });
  const featured = items.find(({ machine }) => machine === FEATURED_ASSET);
  const twinHref = hrefForAsset?.(FEATURED_ASSET, 'twin') ?? `?view=twin&asset=${encodeURIComponent(FEATURED_ASSET)}`;
  const modeLabel = liveMode === null ? 'Unconfirmed' : liveMode ? 'Device ingest' : 'Server simulation';

  return (
    <section className="fleet-page" aria-labelledby="fleet-title">
      {assets.map(([machine]) => <FleetFeed key={machine} machine={machine} onState={report} />)}
      <header className="fleet-hero">
        <div className="fleet-hero-content">
          <p className="fleet-hero-kicker">
            <img className="fleet-hero-mark" src="/resilitwin.svg" alt="" width="18" height="18" /> Equipment operations <span className="fleet-demo-label">Demo website</span>
          </p>
          <h1 id="fleet-title">See what <span>needs attention.</span></h1>
          <p className="fleet-intro">Monitor vibration and inspect each asset’s readings, 3D twin, and event history.</p>
          <div className="fleet-hero-actions">
            <a className="fleet-repo-link" href="https://github.com/ClashLex/RESILITWIN">
              GitHub repo <Icon name="external" size={16} />
            </a>
          </div>
        </div>
        <FeaturedTwin item={featured} href={twinHref} onOpenAsset={onOpenAsset} />
      </header>

      <section id={INVENTORY_ID} ref={inventoryRef} className="fleet-inventory-section" tabIndex={-1} aria-labelledby="fleet-inventory-title">
        <header className="fleet-section-heading">
          <h2 id="fleet-inventory-title">Asset inventory</h2>
          <span className="fleet-mode">Telemetry mode: <strong>{modeLabel}</strong></span>
        </header>
        <FleetSummary items={items} />
        <FleetInventory items={items} onOpenAsset={onOpenAsset} />
      </section>
    </section>
  );
}
