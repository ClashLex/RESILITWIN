import React, { useState } from 'react';
import TrendChart from '../components/TrendChart.jsx';
import FullAlertLog from '../components/FullAlertLog.jsx';
import './analytics.css';

export default function PredictiveAnalytics({ latest, history = [], allAlerts = [], machine, focusEvents = false, focusEventId = null, stale = false }) {
  const [selected, setSelected] = useState(null);
  const source = latest?.dataSource;
  const timestamps = new Set(history.map(sample => `${sample.dataSource}:${sample.timestamp}`));
  const canInspect = alert => timestamps.has(`${alert.dataSource}:${alert.timestamp}`);
  const linked = allAlerts.find(alert => alert.id === focusEventId && canInspect(alert));
  const pin = selected && selected.source === source && selected.routeEventId === focusEventId
    ? selected.time : linked ? Date.parse(linked.timestamp) : null;

  function pinTime(time, eventId = null) {
    setSelected({ source, time, eventId, routeEventId: focusEventId });
  }

  function inspectEvent(alert) {
    pinTime(Date.parse(alert.timestamp), alert.id);
    const trace = document.getElementById('vibration-history');
    const plot = trace?.querySelector('.sp-svg');
    (plot || trace)?.focus({ preventScroll: true });
    trace?.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="analytics-page">
      <div className="an-investigation-layout">
        <FullAlertLog allAlerts={allAlerts} focusEvents={focusEvents} focusEventId={focusEventId}
          canInspect={canInspect} onInspectEvent={inspectEvent} selectedId={selected?.eventId ?? focusEventId} />
        <TrendChart history={history} stale={stale} source={source} pinnedTime={pin} onPinChange={pinTime} />
      </div>
      <p className="an-footnote">Thresholds are for this demonstration. Use asset-specific limits and site procedures for operational decisions.</p>
    </div>
  );
}
