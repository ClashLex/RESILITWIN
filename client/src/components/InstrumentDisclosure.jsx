import React, { useId, useState } from 'react';
import Icon from './Icon.jsx';
import './instruments.css';

export default function InstrumentDisclosure({ title, icon, meta, className = '', children }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);

  return (
    <section className={`instrument-disclosure surface ${className}`} aria-labelledby={`${id}-title`}>
      <h2>
        <button id={`${id}-title`} type="button" className="instrument-disclosure-trigger"
          aria-expanded={expanded} aria-controls={`${id}-panel`} onClick={() => setExpanded(open => !open)}>
          <span className="instrument-disclosure-icon"><Icon name={icon} size={17} /></span>
          <span>{title}</span>
          {meta && <small aria-hidden="true">{meta}</small>}
          <Icon className="instrument-disclosure-chevron" name="down" size={16} />
        </button>
      </h2>
      <div id={`${id}-panel`} className="instrument-disclosure-body" hidden={!expanded}>{children}</div>
    </section>
  );
}
