export const ASSETS = {
  'Motor MK7': { id: 'MK–07', type: 'Induction motor', location: 'Drive assembly' },
  'Compressor CX2': { id: 'CX–02', type: 'Reciprocating compressor', location: 'Air supply line' },
  'Pump PX1': { id: 'PX–01', type: 'Centrifugal pump', location: 'Fluid circulation loop' },
};

export function sourceLabel(source) {
  return { device: 'Live device', 'device-demo': 'Device demo', simulation: 'Server simulation', demo: 'Local simulation' }[source] || 'Unknown source';
}

export function formatTime(timestamp) {
  return timestamp == null ? '—' : new Date(timestamp).toLocaleTimeString('en-GB', { hour12: false });
}
