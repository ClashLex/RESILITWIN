/*
 * Vendored from React Bits: https://reactbits.dev/r/BellToggle-JS-CSS.json
 * Copyright (c) 2026 David Haz. MIT + Commons Clause; see the React Bits license notice.
 * Adapted for dependency-free generic switch behavior.
 */
'use client';

import React from 'react';
import './BellToggle.css';

export default function BellToggle({
  pressed,
  defaultPressed = false,
  offLabel = 'OFF',
  onLabel = 'ON',
  label = 'Toggle',
  ariaLabelledBy,
  ariaDescribedBy,
  onChange,
  disabled = false,
  className = '',
  icon
}) {
  const [inner, setInner] = React.useState(defaultPressed);
  const checked = pressed ?? inner;

  const toggle = () => {
    if (disabled) return;
    if (pressed === undefined) setInner(!checked);
    onChange?.(!checked);
  };

  return (
    <span className={`bell-toggle${className ? ` ${className}` : ''}`} data-on={checked ? 'true' : 'false'} data-disabled={disabled ? '' : undefined}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabelledBy ? undefined : label}
        aria-labelledby={ariaLabelledBy || undefined}
        aria-describedby={ariaDescribedBy || undefined}
        aria-busy={disabled || undefined}
        className="bell-toggle__button"
        disabled={disabled}
        onClick={toggle}
      >
        {icon ? <span className="bell-toggle__bell" aria-hidden="true">{icon}</span> : null}
        <span className="bell-toggle__say" aria-hidden="true">
          <span className="bell-toggle__face bell-toggle__face--off">{offLabel}</span>
          <span className="bell-toggle__face bell-toggle__face--on">{onLabel}</span>
        </span>
      </button>
    </span>
  );
}
