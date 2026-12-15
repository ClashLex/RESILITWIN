export const MACHINES = {
  'Motor MK7': {
    base: 0.5, min: 0.5, reset: 0.5, max: 9.5, step: 0.05, jitter: 0.02, vibNoise: 0.2,
    temp: 60, tempGain: 0.4, tempNoise: 4, tempLimits: [45, 85],
    volt: 228, voltNoise: 5, voltLimits: [215, 240],
    amps: 10.2, ampGain: 0.12, ampNoise: 1, ampLimits: [7, 13], lifeScale: 1.2,
  },
  'Compressor CX2': {
    base: 2.2, min: 1, reset: 1.8, max: 9.8, step: 0.08, jitter: 0.04, vibNoise: 0.3,
    temp: 74, tempGain: 0.5, tempNoise: 6, tempLimits: [55, 96],
    volt: 226, voltNoise: 6, voltLimits: [210, 240],
    amps: 12.8, ampGain: 0.18, ampNoise: 1.5, ampLimits: [9, 16], lifeScale: 1.1,
  },
  'Pump PX1': {
    base: 1.2, min: 0.8, reset: 0.8, max: 9.6, step: 0.06, jitter: 0.03, vibNoise: 0.25,
    temp: 68, tempGain: 0.45, tempNoise: 5, tempLimits: [50, 92],
    volt: 230, voltNoise: 4, voltLimits: [218, 242],
    amps: 11, ampGain: 0.15, ampNoise: 1.2, ampLimits: [8, 14], lifeScale: 1.2,
  },
};

export const HISTORY_LIMIT = 60;
export const VIBRATION_LIMITS = { warning: 4, critical: 7 };
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const noise = (range) => (Math.random() * 2 - 1) * range;
const round = (value, decimals) => Number(value.toFixed(decimals));

export function vibrationStatus(vibration) {
  if (vibration > VIBRATION_LIMITS.critical) return 'CRITICAL';
  return vibration >= VIBRATION_LIMITS.warning ? 'WARNING' : 'NORMAL';
}

export function createSimulation(machine, dataSource = 'simulation') {
  const config = MACHINES[machine];
  let base = config.base;

  return (timestamp = Date.now(), anomaly = false) => {
    base = anomaly ? 8.8 : base + config.step + noise(config.jitter);
    if (base >= config.max) base = config.reset;
    const vibration = round(clamp(base + noise(config.vibNoise), config.min, config.max), 3);
    return {
      timestamp: new Date(timestamp).toISOString(),
      vibration,
      temperature: round(clamp(config.temp + noise(config.tempNoise) + vibration * config.tempGain, ...config.tempLimits), 2),
      voltage: round(clamp(config.volt + noise(config.voltNoise), ...config.voltLimits), 2),
      current: round(clamp(config.amps + noise(config.ampNoise) + vibration * config.ampGain, ...config.ampLimits), 3),
      rul: Math.round(clamp((1 - vibration / config.max) * config.lifeScale * 100, 0, 100)),
      status: vibrationStatus(vibration),
      anomaly: vibration > VIBRATION_LIMITS.critical,
      dataSource,
    };
  };
}
