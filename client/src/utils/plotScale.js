export function plotRange(values, [minimum, maximum, increment]) {
  let low = minimum;
  let high = maximum;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (value < minimum) low = Math.min(low, minimum + Math.floor((value - minimum) / increment) * increment);
    if (value > maximum) high = Math.max(high, maximum + Math.ceil((value - maximum) / increment) * increment);
  }
  return [low, high];
}

export function plotDuration(history) {
  if (history.length < 2) return null;
  const start = Date.parse(history[0].timestamp);
  const end = Date.parse(history.at(-1).timestamp);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return Math.max(1, Math.round((end - start) / 1000));
}
