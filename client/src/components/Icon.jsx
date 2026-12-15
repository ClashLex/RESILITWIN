import React from 'react';

const paths = {
  mark: 'm4 7.5 8-4.5 8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.7 8-4.7M12 12.2V21M8 9.8V6.3m8 7.2v3.8',
  dashboard: 'M3.5 6.5 6 4h14.5v14L18 20H3.5V6.5ZM7 8h10m-10 4h4v5H7v-5Zm7 0h3.5m-3.5 5h3.5',
  cube: 'm3.5 8 8.5-4.5L20.5 8v8.5L12 21l-8.5-4.5V8Zm0 0 8.5 4.5L20.5 8M12 12.5v8.4M8 6l8.5 4.5v3',
  analytics: 'M4 5v14h16M7 15l3.4-4.2 3.4 1.4L19 6m0 0h-3m3 0v3',
  device: 'M7 6h10l2 2v10H5V8l2-2Zm2-3v3m6-3v3m-3 12v3m-3-10h6m-6 3h2',
  plug: 'M8.5 4v4m7-4v4M6 8h12v4l-3.5 3.5h-5L6 12V8Zm6 7.5V21',
  board: 'M6 4h12l2 2v12l-2 2H6l-2-2V6l2-2Zm6 3v3m-4 0h8v5H8v-5Zm2 5v2m4-2v2',
  settings: 'M3.5 7h4l2-2 2 2-2 2-2-2m6 0h7m-17 10h7m2.5 0 2-2 2 2-2 2-2-2m4 0h3',
  spark: 'm12 3.5 2.6 5.7 5.9 2.8-5.9 2.8-2.6 5.7-2.7-5.7L3.5 12l5.8-2.8L12 3.5Zm0 6.7v3.6m-1.8-1.8h3.6',
  arrow: 'M3.5 12h15.8m-5.5-4.5 5.5 4.5-5.5 4.5',
  diagonal: 'M7 17 17 7M9 7h8v8',
  external: 'M12 5H5v14h14v-7M11 13l8-8m-5 0h5v5',
  chevron: 'm9.5 6 5.5 6-5.5 6',
  down: 'm6.5 9.5 5.5 5 5.5-5',
  wave: 'M3 12h3l2.8-6 4.6 12 2.7-6H21m-17 6h1m14-12h1',
  temperature: 'M10 13.5V6l2-2 2 2v7.5l2.5 2.5v2l-2.5 2.5h-4L7.5 18v-2l2.5-2.5Zm2-4v7.5m0 .3h.01m4-9h2m-2 3h2',
  bolt: 'M12.5 3 5 13.5h6L10 21l9-11h-6l1-7h-1.5Z',
  current: 'M3 12h1.5c2.7 0 2.1-5 5-5s2.1 10 5 10 2.3-5 5-5H21',
  shield: 'M12 3.5 19.5 7v7l-2.3 3.8-5.2 2.7-5.2-2.7L4.5 14V7L12 3.5Zm-3 8.3 2 2 4-4.1',
  alert: 'M10.5 4.5h3L21 17l-1.5 2.5h-15L3 17l7.5-12.5Zm1.5 5v4m0 2.8h.01',
  info: 'M7 4h10l3 3v10l-3 3H7l-3-3V7l3-3Zm5 7v5m0-8.1h.01',
  clock: 'M8 4h8l4 4v8l-4 4H8l-4-4V8l4-4Zm4 3.7v4.7l3 2',
  history: 'M4.5 11A8 8 0 1 1 7 18.4m-3-12V11h4.7M12 8v4l3 1.5',
  terminal: 'M5 5h14l2 2v10l-2 2H5l-2-2V7l2-2Zm2.5 4 3 3-3 3m5 0h4',
  sun: 'M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.5 5.5 7 7m10 10 1.5 1.5m0-13L17 7M7 17l-1.5 1.5M10 7.5h4l2.5 2.5v4L14 16.5h-4L7.5 14v-4L10 7.5Z',
  moon: 'M20 14a8.2 8.2 0 0 1-13.5 3.5A8.2 8.2 0 0 1 10 4a8 8 0 0 0 10 10Zm-3-9v4m-2-2h4',
  close: 'm6.5 6.5 11 11m0-11-11 11',
  download: 'M12 4v10m-3.8-3.8L12 14l3.8-3.8M4 15.5v4h16v-4m-12 4h8',
  pause: 'M7 6h3v12H7V6Zm7 0h3v12h-3V6Z',
  play: 'm8 5.5 10 6.5-10 6.5v-13Z',
  trash: 'M5 7h14m-9-3h4l2 3m2 0-1 13H7L6 7m4 4v5m4-5v5',
  check: 'm5.5 12 4.2 4.1 8.8-8.8',
  copy: 'M9 8h10l1 1v10l-1 1H9l-1-1V9l1-1ZM5 16H4V5l1-1h11v1',
  code: 'm8.5 7-5 5 5 5m7-10 5 5-5 5m-2-11-3 12',
  zoomIn: 'M9 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm3.8 8.8 5.7 5.7M7 9h4M9 7v4',
  zoomOut: 'M9 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm3.8 8.8 5.7 5.7M7 9h4',
  reset: 'M5 9a7.5 7.5 0 1 1-.4 5M4 5v5h5m3-2v4l3 1.5',
  reload: 'M4.5 10A7.5 7.5 0 0 1 18 7m1-3v5h-5m5.5 5A7.5 7.5 0 0 1 6 17m-1 3v-5h5',
  layers: 'm12 4 8 4.5-8 4.5-8-4.5L12 4Zm-8 8.5 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5',
  orbit: 'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm-7 1c2-2 6.5.7 9.5 3.5s5.5 7 4.5 8-5.4-1-8.4-3.8-6.6-6.6-5.6-7.7Z',
  callout: 'M5 5h14l2 2v7l-2 2h-6l-4 4v-4H5l-2-2V7l2-2Zm3 6h8',
  focus: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m8-6v6m-3-3h6',
  send: 'M4 4.5 20 12 4 19.5 7 12l-3-7.5ZM7 12h9',
  stop: 'M7.2 7.2h9.6v9.6H7.2z',
  mic: 'M10 4h4l1 1v7l-2 2h-2l-2-2V5l1-1Zm-4 7v2l4 4h4l4-4v-2m-6 6v3m-3 0h6',
  ellipsis: 'M5.5 12h.1m6.35 0h.1m6.35 0h.1',
  note: 'M6 4h8l4 4v12H6V4Zm8 0v4h4M9 12h6m-6 4h4',
  filter: 'M4 5h16v2l-6 6v5l-4 2v-7L4 7V5Z',
  monitor: 'M5 4h14l2 2v10H3V6l2-2Zm7 12v4m-4 0h8',
  signal: 'M4 18v-3m5 3v-6m5 6V9m5 9V6M3 21h17',
  search: 'M9.5 4a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm4 9.5 5.5 5.5',
  key: 'M9 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm3.3 7.8 7 7m-3.5-3.5 2-2m.1 4.1 2-2',
  eye: 'M3 12c2.8-3.7 5.8-5.5 9-5.5s6.2 1.8 9 5.5c-2.8 3.7-5.8 5.5-9 5.5S5.8 15.7 3 12Zm9-2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z',
  eyeOff: 'M5 5l14 14M9 7.2c1-.45 2-.7 3-.7 3.2 0 6.2 1.8 9 5.5-.75 1-1.55 1.9-2.4 2.65M5.3 9.4 3 12c2.8 3.7 5.8 5.5 9 5.5 1 0 2-.2 3-.65',
};

export default function Icon({ name, size = 20, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <path d={paths[name === 'warning' ? 'alert' : name] ?? paths.info} />
    </svg>
  );
}
