import React from 'react';
import Icon from './Icon.jsx';
import ElasticSlider from './react-bits/ElasticSlider.jsx';
import './instruments.css';

export default function InstrumentSlider({
  label, value, min, max, step = 1, onChange, formatValue = String, disabled = false, className = '', icon,
}) {
  const valueText = formatValue(value);

  return (
    <div className={`instrument-slider ${className}`}>
      <div className="instrument-slider-caption">
        <span className="instrument-slider-label">{icon && <Icon name={icon} size={15} />}{label}</span>
        <span aria-hidden="true" className="instrument-slider-value">{valueText}</span>
      </div>
      <div className="instrument-slider-control" data-disabled={disabled || undefined}>
        <ElasticSlider
          value={value}
          startingValue={min}
          maxValue={max}
          isStepped={step > 0}
          stepSize={step}
          onChange={onChange}
          valuePosition="none"
          thumb
          thickness={12}
          activeThickness={12}
          animateValue={false}
          hitSize={44}
          growOnHover={false}
          maxStretch={0}
          bounce={0}
          trackColor="var(--line)"
          rangeColor="var(--accent)"
          thumbColor="var(--surface-raised)"
          contentColor="var(--muted)"
          ariaLabel={label}
          formatValue={formatValue}
          disabled={disabled}
          className="instrument-elastic-slider"
        />
      </div>
      <div className="instrument-slider-limits" aria-hidden="true"><span>{formatValue(min)}</span><span>{formatValue(max)}</span></div>
    </div>
  );
}
