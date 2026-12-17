/*
 * Vendored/adapted from React Bits AnimatedList JS-CSS
 * https://reactbits.dev/r/AnimatedList-JS-CSS.json
 * Copyright (c) 2026 David Haz. MIT + Commons Clause; see the React Bits license notice.
 * HugeIcons imports removed; app supplies custom row content.
 */
'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './AnimatedList.css';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const THEMES = {
  dark: {
    '--al-frame': 'transparent', '--al-frame-edge': 'transparent', '--al-frame-highlight': 'transparent',
    '--al-tile': 'transparent', '--al-tile-edge': 'transparent', '--al-tile-highlight': 'transparent',
    '--al-well': 'color-mix(in srgb, currentColor 12%, transparent)', '--al-ink': 'var(--text)',
    '--al-muted': 'var(--muted)', '--al-thumb': 'var(--line)', '--al-ring': 'var(--focus-ring-outer, var(--accent))',
    '--al-ring-fill': 'color-mix(in srgb, var(--accent) 8%, transparent)', '--al-active': 'none', '--al-press': 'none'
  },
  light: {
    '--al-frame': 'transparent', '--al-frame-edge': 'transparent', '--al-frame-highlight': 'transparent',
    '--al-tile': 'transparent', '--al-tile-edge': 'transparent', '--al-tile-highlight': 'transparent',
    '--al-well': 'color-mix(in srgb, currentColor 12%, transparent)', '--al-ink': 'var(--text)',
    '--al-muted': 'var(--muted)', '--al-thumb': 'var(--line)', '--al-ring': 'var(--focus-ring-outer, var(--accent))',
    '--al-ring-fill': 'color-mix(in srgb, var(--accent) 8%, transparent)', '--al-active': 'none', '--al-press': 'none'
  }
};

const size = value => (typeof value === 'number' ? `${value}px` : value);

export default function AnimatedList({
  items = [], onItemSelect, renderItem, selectedId = null,
  selectOnHover = false, enableArrowNavigation = true, loop = false,
  animation = 'none', animateOnce = true, stagger = 0,
  showGradients = false, fadeSize = 0, displayScrollbar = true,
  frame = false, theme = 'dark', accentColor, radius = 0, gap = 0,
  width = '100%', maxHeight = 440, className = '', itemClassName = '', style
}) {
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const indicatorRef = useRef(null);
  const ringRef = useRef(null);
  const itemRefs = useRef([]);
  const [activeId, setActiveId] = useState(null);
  const selected = items.findIndex(item => item.id === selectedId);
  const focused = items.findIndex(item => item.id === activeId);
  const active = focused >= 0 ? focused : selected;
  const activeRef = useRef(active);
  const baseId = useId();
  activeRef.current = active;

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const indicator = indicatorRef.current;
    const ring = ringRef.current;
    if (!root || !viewport || !track || !indicator || !ring) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const place = snap => {
      const item = itemRefs.current[activeRef.current];
      if (!item) { indicator.style.opacity = '0'; return; }
      indicator.style.opacity = '1';
      indicator.style.transform = `translate3d(0, ${item.offsetTop}px, 0)`;
      indicator.style.height = `${item.offsetHeight}px`;
      ring.style.transition = reduced || snap || animation === 'none' ? 'none' : 'transform 180ms ease, opacity 180ms ease';
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place(true));
    if (observer) { observer.observe(viewport); observer.observe(track); }

    const onKey = event => {
      if (!enableArrowNavigation || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.activeElement !== viewport) return;
      const count = items.length;
      if (!count) return;
      let next = null;
      if (event.key === 'ArrowDown') next = activeRef.current < 0 ? 0 : activeRef.current + 1;
      else if (event.key === 'ArrowUp') next = activeRef.current < 0 ? count - 1 : activeRef.current - 1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = count - 1;
      else if (event.key === 'Enter' || event.key === ' ') next = Math.max(0, activeRef.current);
      if (next === null) return;
      event.preventDefault();
      if (event.key === 'Enter' || event.key === ' ') {
        onItemSelect?.(items[next], next);
        return;
      }
      next = loop ? (next + count) % count : Math.min(count - 1, Math.max(0, next));
      setActiveId(items[next].id);
    };

    viewport.addEventListener('keydown', onKey);
    place(true);
    return () => {
      observer?.disconnect();
      viewport.removeEventListener('keydown', onKey);
    };
  }, [items, active, animation, enableArrowNavigation, loop, onItemSelect]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const item = itemRefs.current[active];
    if (!viewport || !track || !item) return;
    const top = track.offsetTop + item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < viewport.scrollTop) viewport.scrollTo({ top: Math.max(0, top - 4), behavior: 'auto' });
    else if (bottom > viewport.scrollTop + viewport.clientHeight) viewport.scrollTo({ top: bottom - viewport.clientHeight + 4, behavior: 'auto' });
  }, [active]);

  const handleViewportFocus = () => {
    if (activeRef.current < 0 && items.length > 0 && items[0]?.id !== undefined) {
      setActiveId(items[0].id);
    }
  };

  const choose = (item, index) => {
    setActiveId(item.id);
    viewportRef.current?.focus({ preventScroll: true });
    onItemSelect?.(item, index);
  };

  return (
    <div ref={rootRef} className={`animated-list${frame ? ' animated-list--framed' : ''} ${className}`.trim()}
      data-animated={animation !== 'none' ? '' : undefined}
      style={{ ...(THEMES[theme] ?? THEMES.dark), '--al-radius': `${radius}px`, '--al-gap': `${gap}px`,
        '--al-width': size(width), '--al-accent': accentColor || 'var(--focus-ring-outer, var(--al-ink))', ...style }}>
      <div ref={viewportRef} className={`animated-list__viewport${displayScrollbar ? '' : ' animated-list__viewport--bare'}`}
        role="listbox" tabIndex={0} aria-label="Recent vibration events"
        aria-activedescendant={active >= 0 ? `${baseId}-${active}` : undefined}
        onFocus={handleViewportFocus}
        style={{ maxHeight: size(maxHeight) }}>
        <div ref={trackRef} className="animated-list__track">
          {items.map((item, index) => {
            const entry = item !== null && typeof item === 'object' ? item : { title: item };
            const isSelected = index === selected;
            const isActive = index === active;
            return (
              <div key={entry.id ?? index} ref={element => { itemRefs.current[index] = element; }}
                id={`${baseId}-${index}`} className={`animated-list__item ${itemClassName}`.trim()}
                role="option" aria-selected={isSelected} aria-label={entry.ariaLabel || undefined}
                data-index={index} data-selected={isSelected ? '' : undefined}
                data-active={isActive ? '' : undefined}
                onClick={() => choose(item, index)}>
                {renderItem ? renderItem(item, index, isSelected) : (
                  <><span className="animated-list__text"><span className="animated-list__title">{entry.title}</span>
                  {entry.description && <span className="animated-list__description">{entry.description}</span>}</span>
                  {entry.meta && <span className="animated-list__meta">{entry.meta}</span>}</>
                )}
                <span className="animated-list__rim" aria-hidden="true" />
              </div>
            );
          })}
          <span ref={indicatorRef} className="animated-list__indicator" aria-hidden="true"><span ref={ringRef} className="animated-list__ring" /></span>
        </div>
      </div>
      {frame && <span className="animated-list__frame-rim" aria-hidden="true" />}
    </div>
  );
}
