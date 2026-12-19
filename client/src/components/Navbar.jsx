import React from 'react';
import Icon from './Icon.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import { activateWorkspaceLink } from '../utils/workspaceLocation.js';

export default function Navbar({ view, hrefForView, onNavigate, onOpenAssistant, unreadCount, theme, toggleTheme }) {
  const isHome = view === 'fleet';
  const fleetHref = hrefForView('fleet');
  const settingsHref = hrefForView('settings');

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <a className="app-brand" href={fleetHref} aria-label="ResiliTwin home"
          aria-current={isHome ? 'page' : undefined}
          onClick={event => activateWorkspaceLink(event, () => onNavigate('fleet'))}>
          <span className="app-brand-mark"><img src="/resilitwin.svg" alt="" width="30" height="30" /></span>
          <strong>ResiliTwin</strong>
        </a>
        <div className="app-actions">
          {onOpenAssistant && (
            <button type="button" className="app-assistant" onClick={onOpenAssistant} aria-haspopup="dialog"
              aria-label={unreadCount ? `AI assistant, ${unreadCount} unread` : 'AI assistant'}>
              <Icon name="spark" size={16} /><span>Assistant</span>
              {unreadCount > 0 && <small>{unreadCount}</small>}
            </button>
          )}
          <a
            className="app-action-icon app-settings-link"
            href={settingsHref}
            aria-label="Settings"
            title="Settings"
            aria-current={view === 'settings' ? 'page' : undefined}
            onClick={event => activateWorkspaceLink(event, () => onNavigate('settings'))}
          >
            <Icon name="settings" size={16} />
          </a>
          <ThemeSwitch theme={theme} onToggle={toggleTheme} />
        </div>
      </div>
    </header>
  );
}
