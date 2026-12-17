import React from 'react';
import BellToggle from './react-bits/BellToggle.jsx';

/** Shared controlled wrapper for live/simulation device mode. */
export default function DeviceModeToggle({
  liveMode,
  modeBusy = false,
  onToggleLiveMode,
  label = 'Live device mode',
  ariaLabelledBy,
  ariaDescribedBy
}) {
  return (
    <BellToggle
      pressed={!!liveMode}
      offLabel="OFF"
      onLabel="ON"
      label={label}
      ariaLabelledBy={ariaLabelledBy}
      ariaDescribedBy={ariaDescribedBy}
      disabled={modeBusy}
      onChange={onToggleLiveMode}
      className="device-mode-toggle"
    />
  );
}
