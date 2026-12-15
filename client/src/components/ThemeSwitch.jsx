import React from 'react';

export default function ThemeSwitch({ theme, onToggle }) {
  const dark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      className="app-theme-button"
      aria-label="Dark appearance"
      aria-checked={dark}
      title={dark ? 'Switch to light appearance' : 'Switch to dark appearance'}
      onClick={onToggle}
    >
      <svg width="58" height="28" viewBox="0 0 58 28" aria-hidden="true" focusable="false">
        <rect className="app-theme-track" x=".5" y=".5" width="57" height="27" rx="13.5" />
        <circle className="app-theme-thumb" cx="14" cy="14" r="10.5" />
        <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <g className="app-theme-day" transform="translate(6 6)">
            <circle cx="8" cy="8" r="3" />
            <path d="M8 2v1.2m0 9.6V14M2 8h1.2m9.6 0H14M3.75 3.75l.85.85m6.8 6.8.85.85m0-8.5-.85.85m-6.8 6.8-.85.85" />
          </g>
          <g className="app-theme-night" transform="translate(36 6)">
            <path d="M13.2 9.3a5.25 5.25 0 1 1-6.5-6.5 5.2 5.2 0 0 0 6.5 6.5Z" />
            <path d="M11.8 2.8v3m-1.5-1.5h3" />
          </g>
        </g>
      </svg>
    </button>
  );
}
