import React, { lazy, Suspense, useEffect, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import AssetHeader, { AssetPicker } from './components/AssetHeader.jsx';
import AssetMonitor from './components/AssetMonitor.jsx';
import ActionButton from './components/ActionButton.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import Icon from './components/Icon.jsx';
import { useWebSocket } from './hooks/useWebSocket.js';
import useCriticalReports from './hooks/useCriticalReports.js';
import useWorkspaceMode from './hooks/useWorkspaceMode.js';
import useWorkspaceNavigation from './hooks/useWorkspaceNavigation.js';
import { buildSnapshot } from './utils/buildSnapshot.js';
import { sourceLabel } from './utils/telemetry.js';
import { ASSET_VIEWS, activateWorkspaceLink, isAssetView, WORKSPACE_VIEWS } from './utils/workspaceLocation.js';
import { useTheme } from './context/ThemeContext.jsx';
import './components/workspace-shell.css';

const FleetPage = lazy(() => import('./pages/FleetPage.jsx'));
const TwinInspection = lazy(() => import('./pages/TwinInspection.jsx'));
const PredictiveAnalytics = lazy(() => import('./pages/PredictiveAnalytics.jsx'));
const ConnectDevice = lazy(() => import('./pages/ConnectDevice.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

function Notice({ children, icon = 'info', onDismiss }) {
  return (
    <div className="app-notice" role="status">
      <Icon name={icon} size={17} />
      <span>{children}</span>
      {onDismiss && <ActionButton className="button button-icon" aria-label="Dismiss message" onClick={onDismiss}>
        <Icon name="close" size={16} />
      </ActionButton>}
    </div>
  );
}

function DeviceViewWrapper({ overviewHref, onOpenOverview, pickerProps, children }) {
  return (
    <>
      <div className="device-topbar">
        <nav className="asset-breadcrumb" aria-label="Breadcrumb">
          <a href={overviewHref} onClick={event => activateWorkspaceLink(event, onOpenOverview)}>Overview</a>
          <Icon name="chevron" size={12} />
          <span aria-current="page">Devices</span>
        </nav>
        <div className="device-target"><span>Target asset</span><AssetPicker {...pickerProps} /></div>
      </div>
      {children}
    </>
  );
}

export default function App() {
  const { route, hrefFor, navigate } = useWorkspaceNavigation();
  const { machine, view } = route;
  const assetView = isAssetView(view);
  const { theme, toggleTheme } = useTheme();
  const [notice, setNotice] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const {
    latest, history, alerts, allAlerts, connected, initializing, isDemoMode, stale, staleReason, triggerLocalAnomaly,
  } = useWebSocket(machine, { enabled: view !== 'fleet' });
  const { mode, modeBusy, toggleMode, triggerAnomaly } = useWorkspaceMode({
    machine, isDemoMode, triggerLocalAnomaly, onNotice: setNotice,
  });
  const source = latest?.dataSource;
  const isDevice = source === 'device' || source === 'device-demo';
  const deviceStatus = mode.liveMode ? (isDevice && !stale ? 'connected' : 'disconnected') : 'simulation';
  const snapshot = buildSnapshot(latest, history, allAlerts, mode.liveMode, machine, connected, stale);
  const { machineAlerts, unread, ackAlert } = useCriticalReports({
    machine, snapshot, connected, stale, latest, enabled: view !== 'fleet',
  });
  const assistantOpen = view !== 'fleet' && chatOpen;
  const currentView = [...WORKSPACE_VIEWS, ...ASSET_VIEWS].find(item => item.id === view);
  const waiting = !latest && staleReason === 'awaiting-device-sample';
  const sourceText = initializing ? 'Connecting' : waiting ? 'Waiting for device' : stale ? 'Last known · stale' : sourceLabel(source);

  useEffect(() => {
    setNotice('');
    if (view === 'fleet') setChatOpen(false);
  }, [machine, view]);

  useEffect(() => {
    document.title = `${assetView ? `${machine} · ` : ''}${currentView.label} | ResiliTwin`;
  }, [assetView, machine, currentView.label]);

  function changeMachine(next) {
    if (next !== machine && !modeBusy) {
      setNotice('');
      navigate(view, { machine: next, focus: false });
    }
  }

  const pickerProps = { machine, onChangeMachine: changeMachine, disabled: modeBusy };
  return (
    <div className="app-frame" data-assistant-open={assistantOpen || undefined}>
      <div className="app-primary">
        <a className="skip-link" href="#workspace-main">Skip to main content</a>
        <Navbar view={view} hrefForView={hrefFor} onNavigate={navigate} theme={theme} toggleTheme={toggleTheme}
          onOpenAssistant={view === 'fleet' ? null : () => setChatOpen(true)} unreadCount={unread} />
        <main className="app-main" id="workspace-main" data-asset-view={assetView || undefined} tabIndex={-1}>
          {assetView && (
            <AssetHeader machine={machine} view={view} hrefFor={hrefFor} onNavigate={navigate}
              onChangeMachine={changeMachine} modeBusy={modeBusy} latest={latest} stale={stale} sourceText={sourceText} />
          )}
          {notice && <Notice icon="alert" onDismiss={() => setNotice('')}>{notice}</Notice>}
          {assetView && !stale && !waiting && mode.liveMode && !isDevice && !initializing && (
            <Notice icon="device">Live readings are unavailable for {machine}. Showing {sourceText.toLowerCase()}.</Notice>
          )}
          {assetView && stale && <Notice icon="clock">New data is unavailable. The displayed values are last known readings.</Notice>}
          {assetView && source === 'device-demo' && <Notice icon="device">Prototype stream: vibration, voltage, and current are sample values.</Notice>}
          <Suspense fallback={<p className="app-loading" role="status"><Icon name="signal" size={18} />Loading {currentView.label.toLowerCase()}…</p>}>
            {view === 'fleet' && (
              <FleetPage hrefForAsset={(asset, view = 'dashboard') => hrefFor(view, asset)}
                onOpenAsset={(asset, view = 'dashboard') => navigate(view, { machine: asset })}
                liveMode={mode.reachable ? mode.liveMode : null} />
            )}
            {view === 'dashboard' && (
              <AssetMonitor key={machine} machine={machine} latest={latest} source={source} stale={stale}
                history={history} alerts={alerts} connected={connected} historyHref={hrefFor('analytics', machine, true)}
                onOpenHistory={id => navigate('analytics', { eventHistory: true, eventId: id })}
                onOpenTwin={() => navigate('twin')} onOpenDevice={() => navigate('device')}
                onSimulateAnomaly={!stale && (source === 'simulation' || isDemoMode) ? triggerAnomaly : null}
                anomalyDisabled={initializing || (mode.liveMode && !isDemoMode)} />
            )}
            {view === 'twin' && <TwinInspection sensorData={latest} status={latest?.status} theme={theme} machine={machine} stale={stale} />}
            {view === 'analytics' && <PredictiveAnalytics key={machine} latest={latest} history={history} allAlerts={allAlerts} machine={machine}
              focusEvents={route.eventHistory} focusEventId={route.eventId} stale={stale} />}
            {view === 'device' && (
              <DeviceViewWrapper overviewHref={hrefFor('fleet')} onOpenOverview={() => navigate('fleet')} pickerProps={pickerProps}>
                <ConnectDevice deviceStatus={deviceStatus} liveMode={mode.liveMode} machine={machine}
                  onToggleLiveMode={toggleMode} modeBusy={modeBusy} />
              </DeviceViewWrapper>
            )}
            {view === 'settings' && <SettingsPage machine={machine} liveMode={mode.liveMode} onToggleLiveMode={toggleMode}
              deviceStatus={deviceStatus} modeBusy={modeBusy} onTokenSave={() => setNotice('')}
              overviewHref={hrefFor('fleet')} onOpenOverview={() => navigate('fleet')}
              deviceHref={hrefFor('device')} onOpenDevice={() => navigate('device')} />}
          </Suspense>
        </main>
      </div>
      <ChatPanel key={machine} isOpen={assistantOpen} onClose={() => setChatOpen(false)} snapshot={snapshot} latest={latest}
        aiAlerts={machineAlerts.filter(alert => !alert.read)} onAckAlert={ackAlert} status={latest?.status} machine={machine} />
    </div>
  );
}
