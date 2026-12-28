/** Kleine Wortbausteine für Vorräte. */
import type { Level } from './economyContent';

/** Kleinere Änderungen je Minute sind Rauschen. */
export const STEADY = 0.5;

export const count = (amount: number, one: string, many: string, none: string): string =>
  (amount === 0 ? none : `${amount} ${amount === 1 ? one : many}`);

export function describeTrend(perMinute: number | null): string {
  if (perMinute === null) return 'wird noch beobachtet';
  if (Math.abs(perMinute) < STEADY) return 'bleibt etwa gleich';
  const amount = Math.max(1, Math.round(Math.abs(perMinute)));
  return perMinute > 0 ? `steigt, etwa ${amount} je min` : `sinkt, etwa ${amount} je min`;
}

export function stockVerdict(level: Level): string {
  switch (level) {
    case 'full': return 'Dein Lager ist voll: Mehr passt nicht hinein.';
    case 'low': return 'Das ist wenig.';
    case 'empty': return 'Es ist nichts mehr da. Baustellen müssen warten.';
    case 'normal': return 'Das reicht erst einmal.';
  }
}
