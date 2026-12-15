import React from 'react';
import Icon from './Icon.jsx';
import AnimatedList from './react-bits/AnimatedList.jsx';
import { formatTime, sourceLabel } from '../utils/telemetry.js';
import { activateWorkspaceLink } from '../utils/workspaceLocation.js';

export default function AlertPanel({ alerts, latest, historyHref, onOpenHistory, onInspectEvent, inspectedEvent }) {
  const renderEvent = alert => {
    const severity = alert.severity[0] + alert.severity.slice(1).toLowerCase();
    return (
      <div className={`event-reading tone-${alert.severity.toLowerCase()}`}>
        <span className="event-icon" aria-hidden="true"><Icon name={alert.severity === 'NORMAL' ? 'check' : 'alert'} size={16} /></span>
        <span className="event-copy">
          <strong>{alert.message}</strong>
          <span><time dateTime={alert.timestamp}>{formatTime(alert.timestamp)}</time> · {sourceLabel(alert.dataSource)} · {severity}</span>
        </span>
      </div>
    );
  };

  return (
    <section className="event-panel" aria-labelledby="events-title">
      <header className="monitor-panel-head">
        <h2 id="events-title">Vibration events</h2>
        <a href={historyHref} onClick={event => activateWorkspaceLink(event, () => onOpenHistory())}>
          Event history <Icon name="arrow" size={15} />
        </a>
      </header>
      {alerts.length ? (
        <AnimatedList
          items={alerts.map(alert => ({
            ...alert,
            ariaLabel: `${alert.message}. ${formatTime(alert.timestamp)}. ${sourceLabel(alert.dataSource)}. ${alert.severity} severity.`
          }))}
          selectedId={inspectedEvent}
          onItemSelect={alert => onInspectEvent(alert)}
          renderItem={renderEvent}
          animation="none"
          animateOnce
          selectOnHover={false}
          enableArrowNavigation
          loop={false}
          showGradients={false}
          displayScrollbar
          frame={false}
          theme="dark"
          radius={0}
          gap={0}
          width="100%"
          maxHeight="100%"
          className="event-list"
          itemClassName="event-row"
        />
      ) : (
        <p className="event-empty">{latest ? 'No vibration threshold changes in this session.' : 'Waiting for the first reading.'}</p>
      )}
    </section>
  );
}
