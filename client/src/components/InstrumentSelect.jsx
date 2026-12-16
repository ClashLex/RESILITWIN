import React from 'react';
import GlideSelect from './react-bits/GlideSelect.jsx';
import './instruments.css';

export default function InstrumentSelect({ label, ariaLabelledBy, value, options, onChange, disabled, icon, className = '' }) {
  return (
    <GlideSelect
      ariaLabel={label}
      ariaLabelledBy={ariaLabelledBy}
      className={className}
      options={options}
      value={value}
      onChange={nextValue => onChange?.(nextValue)}
      disabled={disabled}
      icon={icon}
      placeholder="Choose an option"
      size="md"
      menuWidth={238}
      placement="bottom"
      align="right"
    />
  );
}
