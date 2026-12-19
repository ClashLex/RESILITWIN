import React from 'react';
import Icon from './Icon.jsx';
import PillNav from './react-bits/PillNav.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import { activateWorkspaceLink, isAssetView } from '../utils/workspaceLocation.js';

// Map PillNav onto the app's monochrome tokens (no hue) with a 48px bar so
// items keep a ~40px touch target. The brand stays outside PillNav (showLogo false).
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

export default function Navbar({ view, hrefForView, onNavigate, onOpenAssistant, unreadCount, theme, toggleTheme }) {
  const fleetHref = hrefForView('fleet');
  const isHome = view === 'fleet';
  const inFleetContext = view === 'fleet' || isAssetView(view);
  const primaryItems = [{
    label: 'Overview',
    href: fleetHref,
    route: 'fleet',
    // The overview contains the asset views, so mark it as the current location there.
    ariaCurrent: view === 'fleet' ? 'page' : isAssetView(view) ? 'location' : undefined
  }];
  const utilityItems = [
    { label: 'Devices', href: hrefForView('device'), route: 'device' },
    { label: 'Settings', href: hrefForView('settings'), route: 'settings' }
  ];
  const utilityActiveHref = view === 'device' || view === 'settings' ? hrefForView(view) : null;

  const handleItemClick = (item, _index, event) => {
    activateWorkspaceLink(event, () => onNavigate(item.route));
  };
  const pillProps = {
    showLogo: false,
    theme: theme === 'light' ? 'light' : 'dark',
    layout: 'split',
    size: 'md',
    surface: 'solid',
    itemStyle: 'bare',
    hoverEffect: 'fill',
    indicator: 'pill',
    intro: false,
    collapse: 'auto',
    onItemClick: handleItemClick,
    style: pillStyle
  };

  return (
    <header className={`app-header${isHome ? ' app-header-home' : ''}`}>
      <div className="app-header-inner">
        <a className="app-brand" href={fleetHref} aria-label="ResiliTwin home"
          aria-current={isHome ? 'page' : undefined}
          onClick={event => activateWorkspaceLink(event, () => onNavigate('fleet'))}>
          <span className="app-brand-mark"><img src="/resilitwin.svg" alt="" width="30" height="30" /></span>
          <strong>ResiliTwin</strong>
        </a>
        {!isHome && <PillNav {...pillProps} className="app-primary-nav" ariaLabel="Operations"
          items={primaryItems} activeHref={inFleetContext ? fleetHref : null} />}
        <PillNav {...pillProps} className="app-utility-nav" ariaLabel="Workspace"
          items={utilityItems} activeHref={utilityActiveHref} />
        <div className="app-actions">
          {onOpenAssistant && (
            <button type="button" className="app-assistant" onClick={onOpenAssistant} aria-haspopup="dialog"
              aria-label={unreadCount ? `AI assistant, ${unreadCount} unread` : 'AI assistant'}>
              <Icon name="spark" size={16} /><span>Assistant</span>
              {unreadCount > 0 && <small>{unreadCount}</small>}
            </button>
          )}
          <ThemeSwitch theme={theme} onToggle={toggleTheme} />
        </div>
      </div>
    </header>
  );
}
