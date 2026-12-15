import React, { forwardRef, useState } from 'react';
import SpecularButton from './react-bits/SpecularButton.jsx';

const ActionButton = forwardRef(function ActionButton({ type = 'button', className = '', onPointerEnter, onPointerLeave, ...props }, ref) {
  const [highlighted, setHighlighted] = useState(false);
  return (
    <SpecularButton
      {...props}
      ref={ref}
      type={type}
      size="sm"
      radius={6}
      tint="#ffffff"
      tintOpacity={0}
      textColor="currentColor"
      lineColor="#b8b8b8"
      baseColor="#ffffff"
      intensity={0.55}
      idleIntensity={0.025}
      autoAnimate={false}
      effectEnabled={highlighted && !props.disabled}
      onPointerEnter={event => {
        onPointerEnter?.(event);
        if (event.pointerType === 'mouse' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setHighlighted(true);
      }}
      onPointerLeave={event => {
        onPointerLeave?.(event);
        setHighlighted(false);
      }}
      className={`action-button ${className}`.trim()}
    />
  );
});

export default ActionButton;
