export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)} %`;
}

export function formatTile(x: number, y: number): string {
  return `${Math.floor(x)} | ${Math.floor(y)}`;
}

/** Zahl mit Vorzeichen und echtem Minuszeichen. */
export function formatSigned(value: number): string {
  const whole = Math.round(value);
  return whole > 0 ? `+${whole}` : whole < 0 ? `−${-whole}` : '±0';
}

/** Grobe Dauer: unter anderthalb Minuten in Sekunden, sonst in Minuten. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'unbegrenzt';
  return seconds < 90 ? `${Math.max(0, Math.ceil(seconds))} s` : `${Math.round(seconds / 60)} min`;
}

/** Feste Dauer, etwa einer Ausbildung: „75 s“, ab anderthalb Minuten „1:45 min“. */
export const formatSpan = (seconds: number): string => (seconds < 90 ? `${Math.round(seconds)} s` : `${formatClock(Math.round(seconds))} min`);
