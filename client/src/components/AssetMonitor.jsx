import React, { useState } from 'react';
import ActionButton from './ActionButton.jsx';
import AlertPanel from './AlertPanel.jsx';
import DiagnosticConsole from './DiagnosticConsole.jsx';
import Icon from './Icon.jsx';
import VibrationChart from './VibrationChart.jsx';
import './asset-monitor.css';

export default function AssetMonitor({
  machine, latest, source, stale, history, alerts, connected, historyHref, onOpenHistory,
  onOpenTwin, onOpenDevice, onSimulateAnomaly, anomalyDisabled,
}) {
  const [channel, setChannel] = useState('vibration');
  const [selection, setSelection] = useState(null);
  const inspection = selection?.source === source ? selection : null;
  const hasTools = Boolean(onOpenTwin || onOpenDevice || onSimulateAnomaly);

  function inspectEvent(alert) {
    if (!history.some(sample => sample.timestamp === alert.timestamp && sample.dataSource === alert.dataSource)) {
      onOpenHistory(alert.id);
      return;
    }
    setChannel('vibration');
    setSelection({ eventId: alert.id, time: Date.parse(alert.timestamp), source: alert.dataSource });
  }

  return (
    <div className="asset-monitor">
      <div className="monitor-workbench surface">
        <VibrationChart history={history} source={source} stale={stale} channel={channel} onSelectChannel={setChannel}
          pinnedTime={inspection?.time} onPinChange={time => setSelection(time === null ? null : { time, source })} />
        <AlertPanel alerts={alerts} latest={latest} historyHref={historyHref} onOpenHistory={onOpenHistory}
          onInspectEvent={inspectEvent} inspectedEvent={channel === 'vibration' ? inspection?.eventId : null} />
        {hasTools && (
          <div className="monitor-tools">
            <div className="monitor-tool-actions" role="group" aria-label="Asset tools">
              {onOpenTwin && <ActionButton className="monitor-tool" onClick={onOpenTwin}>
                <Icon name="cube" size={15} /> Inspect equipment
              </ActionButton>}
              {onOpenDevice && <ActionButton className="monitor-tool" onClick={onOpenDevice}>
                <Icon name="device" size={15} /> Device setup
              </ActionButton>}
              {onSimulateAnomaly && <ActionButton className="monitor-tool" disabled={anomalyDisabled} onClick={onSimulateAnomaly}>
                <Icon name="bolt" size={15} /> Simulate anomaly
              </ActionButton>}
            </div>
          </div>
        )}
      </div>
      <DiagnosticConsole key={machine} latest={latest} machine={machine} connected={connected} />
    </div>
  );
}
