import React, { useId, useState } from 'react';
import ActionButton from '../components/ActionButton.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import Icon from '../components/Icon.jsx';
import DeviceModeToggle from '../components/DeviceModeToggle.jsx';
import { activateWorkspaceLink } from '../utils/workspaceLocation.js';
import OperatorAccess from './OperatorAccess.jsx';
import './settings-controls.css';

const themes = [
  { value: 'light', title: 'Light', icon: 'sun', detail: 'Bright surfaces' },
  { value: 'dark', title: 'Dark', icon: 'moon', detail: 'Dim surfaces' },
  { value: 'system', title: 'System', icon: 'monitor', detail: 'Follow device' },
];

function Panel({ number, title, icon, children }) {
  return (
    <section className="settings-panel surface" aria-labelledby={`settings-title-${number}`}>
      <header className="settings-panel-heading">
        <span className="settings-panel-icon"><Icon name={icon} size={19} /></span>
        <h2 id={`settings-title-${number}`}>{title}</h2>
      </header>
      <div className="settings-panel-content">{children}</div>
    </section>
  );
}

export default function SettingsPage({
  machine, liveMode, onToggleLiveMode, deviceStatus, modeBusy, onTokenSave,
  overviewHref, onOpenOverview, deviceHref, onOpenDevice,
}) {
  const modeId = useId();
  const { theme, appearance, setAppearance } = useTheme();
  const [confirmReload, setConfirmReload] = useState(false);
  const connected = deviceStatus === 'connected';
  const deviceText = connected ? 'Receiving device samples' : liveMode ? 'Waiting for device samples' : 'Server simulation active';

  return (
    <div className="instrument-settings">
      {overviewHref && (
        <nav className="asset-breadcrumb" aria-label="Breadcrumb">
          <a
            href={overviewHref}
            onClick={event => onOpenOverview && activateWorkspaceLink(event, onOpenOverview)}
          >
            Overview
          </a>
          <Icon name="chevron" size={12} />
          <span aria-current="page">Settings</span>
        </nav>
      )}
      <header className="workspace-heading settings-heading">
        <div>
          <h1>Preferences</h1>
          <p>Configure this workspace’s appearance, data mode, and operator session.</p>
        </div>
      </header>

      <div className="settings-sections">
        <Panel number="01" icon="monitor" title="Appearance">
          <p className="settings-panel-copy">Choose a display mode. System follows your device preference; the current effective theme is {theme}.</p>
          <fieldset className="settings-choices settings-theme-choices">
            <legend className="visually-hidden">Appearance</legend>
            {themes.map(option => (
              <label key={option.value} className="settings-theme-choice">
                <input type="radio" name="appearance" value={option.value} checked={appearance === option.value}
                  onChange={() => setAppearance(option.value)} />
                <span className="settings-choice-label">
                  <span className="settings-theme-icon"><Icon name={option.icon} size={17} /></span>
                  <span><strong>{option.title}</strong><small>{option.detail}</small></span>
                  <span className="settings-choice-mark" aria-hidden="true"><Icon name="check" size={13} /></span>
                </span>
              </label>
            ))}
          </fieldset>
        </Panel>

        <Panel number="02" icon="signal" title="Device and server mode">
          <p className="settings-panel-copy">Choose live device readings or server simulation for all assets. Devices that connect without specifying an asset use the target shown below.</p>
          <div className="settings-ingest">
            <div>
              <strong id={`${modeId}-label`}>Live device mode</strong>
              <small className="settings-mode-context">Current asset: {machine}</small>
              <small id={`${modeId}-status`} role="status">{modeBusy ? 'Applying change…' : deviceText}</small>
            </div>
            <DeviceModeToggle
              liveMode={liveMode}
              modeBusy={modeBusy}
              onToggleLiveMode={onToggleLiveMode}
              ariaLabelledBy={`${modeId}-label`}
              ariaDescribedBy={`${modeId}-status`}
            />
          </div>
          {deviceHref && (
            <div className="settings-device-guide">
              <p className="settings-panel-copy">Need wiring diagrams, libraries, or board firmware for {machine}?</p>
              <a
                className="button settings-device-link"
                href={deviceHref}
                onClick={event => onOpenDevice && activateWorkspaceLink(event, onOpenDevice)}
              >
                <Icon name="device" size={16} />
                Device setup guide
                <Icon name="arrow" size={14} />
              </a>
            </div>
          )}
        </Panel>

        <Panel number="03" icon="shield" title="Session access">
          <OperatorAccess onSave={onTokenSave} />
          <div className="settings-session">
            <div>
              <h3>Refresh workspace</h3>
              <p className="settings-panel-copy">Reloading refreshes the connection and clears the assistant conversation. Your current page and asset stay selected.</p>
            </div>
            <div className="settings-session-actions">
              {confirmReload ? <>
                <ActionButton className="button" onClick={() => window.location.reload()}><Icon name="reload" size={16} /> Confirm reload</ActionButton>
                <ActionButton className="button" onClick={() => setConfirmReload(false)}>Cancel</ActionButton>
              </> : (
                <ActionButton className="button" onClick={() => setConfirmReload(true)}><Icon name="reload" size={16} /> Reload workspace</ActionButton>
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
