import type { TilePos } from '../core/contracts';
import type { Message, MessagePart } from './messages';

export const HISTORY_SIZE = 30;
export const VISIBLE_SIZE = 4;
/** Sichtbare Dauer in echten Sekunden, Warnungen bleiben länger. */
export const LIFETIME = { info: 7, warn: 12 } as const;
/** Gleiches innerhalb dieser Spielzeit in Sekunden wird zusammengefasst. */
export const MERGE_SECONDS = 120;
/** So lange zählt eine Wiederholung am selben Ort nur mit, statt sich erneut zu zeigen (Spielzeit in Sekunden). */
export const QUIET_SECONDS = 120;

/** Sammelmeldungen wie volle Lager beschreiben einen Zustand, der oft wiederkehrt. Sie melden sich darum viel seltener zurück. */
export const STATE_QUIET_SECONDS = 600;

export interface TickerEntry extends Message {
  readonly id: number;
  /** Betroffene Dinge und die Spielzeit, zu der sie zuletzt gemeldet wurden. */
  readonly parts: Map<string, number>;
  at: TilePos | null;
  /** Wie oft dieselbe Meldung kam. Sammelmeldungen zählen nicht, sie beschreiben einen Zustand. */
  count: number;
  /** Verbleibende sichtbare Zeit, danach steht sie nur noch in der Chronik. */
  left: number;
  /** Spielzeit der letzten Meldung in Sekunden. */
  clock: number;
  /** Spielzeit, zu der sie zuletzt eingeblendet wurde. */
  shownAt: number;
}

const isSamePlace = (a: TilePos | null, b: TilePos | null): boolean => a?.x === b?.x && a?.y === b?.y;

/** Meldungsliste ohne DOM: fasst Wiederholungen zusammen, blendet aus und merkt sich die letzten. */
export class TickerLog {
  /** Neueste zuerst. */
  private list: TickerEntry[] = [];
  private nextId = 1;
  /** Steigt bei jeder sichtbaren Änderung. */
  revision = 0;

  get history(): readonly TickerEntry[] { return this.list; }
  /** Zuletzt eingeblendete zuerst. Stille Wiederholungen ändern die Reihenfolge nicht. */
  get visible(): readonly TickerEntry[] {
    return this.list.filter(({ left }) => left > 0).sort((a, b) => b.shownAt - a.shownAt).slice(0, VISIBLE_SIZE);
  }

  push({ text, detail, tone, part, opens, leads, isQuiet: isSilent = false }: Message, at: TilePos | null, clock: number): TickerEntry {
    const known = this.list.find((entry) =>
      entry.text === text && (part ? entry.parts.size > 0 : entry.detail === detail) 
      && clock - entry.clock <= (part ? STATE_QUIET_SECONDS : MERGE_SECONDS));
    const entry: TickerEntry = known
      ?? { id: this.nextId++, text, detail, tone, opens, leads, at, parts: new Map(), count: 0, left: 0, clock, shownAt: clock };
    const isNews = part ? this.collect(entry, part, clock) : !isSamePlace(entry.at, at);
    const isQuiet = known !== undefined && !isNews && clock - known.shownAt < (part ? STATE_QUIET_SECONDS : QUIET_SECONDS);
    entry.at = at;
    entry.count = part ? 1 : entry.count + 1;
    entry.clock = clock;
    if (!isQuiet && !isSilent) {
      entry.left = LIFETIME[tone];
      entry.shownAt = clock;
    }
    this.list = [entry, ...this.list.filter((other) => other !== entry)].slice(0, HISTORY_SIZE);
    this.revision += 1;
    return entry;
  }

  /** Nimmt ein Ding in die Sammelmeldung auf, die nur kürzlich gemeldete nennt. True, wenn es neu dabei ist. */
  private collect(entry: TickerEntry, { id, describe }: MessagePart, clock: number): boolean {
    for (const [other, reported] of entry.parts) if (clock - reported > STATE_QUIET_SECONDS) entry.parts.delete(other);
    const isNews = !entry.parts.has(id);
    entry.parts.set(id, clock);
    entry.detail = describe([...entry.parts].filter(([, reported]) => clock - reported <= MERGE_SECONDS).map(([part]) => part));
    return isNews;
  }

  /** `held` bleibt stehen, weil der Zeiger oder der Tastaturfokus darauf liegt. */
  tick(dt: number, held: number | null): void {
    for (const entry of this.list) {
      if (entry.left <= 0 || entry.id === held) continue;
      entry.left -= dt;
      if (entry.left <= 0) this.revision += 1;
    }
  }

  dismiss(id: number): void {
    const entry = this.list.find((other) => other.id === id);
    if (!entry || entry.left <= 0) return;
    entry.left = 0;
    this.revision += 1;
  }

  clear(): void {
    this.list = [];
    this.revision += 1;
  }
}
