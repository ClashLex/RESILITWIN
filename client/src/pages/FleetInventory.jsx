import React from 'react';
import { formatTime } from '../utils/telemetry.js';
import { activateWorkspaceLink } from '../utils/workspaceLocation.js';
import './fleet-inventory.css';

export default function FleetInventory({ items, onOpenAsset }) {
  return (
    <div className="fleet-inventory-list" role="list" aria-label="Monitored assets">
      {items.map(({ machine, asset, state, sample, stale, href }) => {
        const vibration = sample?.vibration;
        const hasVibration = Number.isFinite(vibration);
        const condition = sample?.status.toLowerCase();
        const conditionLabel = condition
          ? `${stale ? 'Last known vibration' : 'Vibration'} · ${condition}`
          : state.label;

        return (
          <article className="fleet-inventory-row" role="listitem" data-stale={stale || undefined} key={machine}>
            <header className="fleet-inventory-identity">
              <p className="fleet-inventory-id">{asset.id}</p>
              <h3>{machine}</h3>
              <p className="fleet-inventory-detail">{asset.type}<span aria-hidden="true"> / </span>{asset.location}</p>
            </header>

            <div className="fleet-inventory-signal">
              <p className="fleet-inventory-condition" data-condition={stale ? 'stale' : condition}>
                <span className="fleet-inventory-condition-mark" aria-hidden="true" />
                {conditionLabel}
              </p>
              {hasVibration && (
                <p className="fleet-inventory-reading">
                  <strong>{vibration.toFixed(2)}</strong> <span>mm/s</span>
                </p>
              )}
            </div>

            <div className="fleet-inventory-source">
              {sample ? (
                <>
                  <p>{state.label}</p>
                  {(stale || state.kind === 'demo') && <p className="fleet-inventory-detail">{state.detail}</p>}
                  <p className="fleet-inventory-time">{stale ? 'Last received' : 'Sample time'} <time dateTime={sample.timestamp}>{formatTime(sample.timestamp)}</time></p>
                </>
              ) : <p className="fleet-inventory-detail">{state.detail}</p>}
            </div>

            <a
              className="fleet-inventory-open"
              href={href}
              aria-label={`Open ${machine}`}
              onClick={event => {
                if (onOpenAsset) activateWorkspaceLink(event, () => onOpenAsset(machine));
              }}
            >
              <span>Open</span><span className="fleet-inventory-open-arrow" aria-hidden="true">→</span>
            </a>
          </article>
        );
      })}
    </div>
  );
}
