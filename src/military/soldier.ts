/** Innerer Zustand einer Einheit. Nach außen gilt nur UnitState. */
import type { BuildingState, CitizenState, SettlementState, SimContext, TilePos, UnitDef, UnitState } from '../core/contracts';
import { unitDef } from '../data/units';
import { citizenName } from '../citizens/names';
import { WALK_SPEED } from '../citizens/movement';
import type { Traveller } from '../citizens/worker';

/** Seitlicher Versatz zur Kachelmitte, damit Reihen nicht wie gestempelt wirken. */
const LANE_OFFSET = 0.12;
/** So viele Namen je Volk stehen zur Wahl, bevor einer doppelt vorkommt. */
const NAME_POOL = 90;

/** Ein Ziel, das Schaden nimmt. */
export type Foe =
  | { readonly kind: 'unit'; readonly unit: UnitState }
  /** Jäger oder Polizist, der seine Stadt verteidigt. */
  | { readonly kind: 'citizen'; readonly citizen: CitizenState }
  | { readonly kind: 'building'; readonly building: BuildingState; readonly city: SettlementState };

export interface Soldier extends Traveller {
  readonly figure: UnitState;
  /** Dasselbe Objekt wie `figure`. */
  readonly unit: UnitState;
  readonly def: UnitDef;
  /** Kachel, die sie bewacht und zu der sie nach einem Kampf zurückkehrt. */
  post: number;
  /** Gemeinsamer Anmarschpunkt eines Angriffsbefehls oder -1. */
  rally: number;
  /** Angehalten: schlägt nur zu, wenn ein Feind in Reichweite kommt. */
  holding: boolean;
  /** Selbst gewähltes Ziel. */
  foe: Foe | null;
  /** Ausgesuchter Standplatz im Kampf oder -1, und für welches Ziel. */
  stand: number;
  standFor: number;
  /** Es gäbe Plätze, aber alle sind besetzt. */
  crowded: boolean;
  /** Sekunden bis zum nächsten Schlag, zur nächsten Umschau und zur nächsten Platzwahl. */
  cooldown: number;
  searchIn: number;
  standIn: number;
  /** Spielzeit des letzten Schlags, ausgeteilt oder eingesteckt. */
  foughtAt: number;
  /** Ziel, zu dem kein Weg führt, und bis wann sie es meidet. */
  avoid: { id: number; until: number } | null;
  /** Außenposten, in dem sie steht. */
  fort: BuildingState | null;
}

export function foeId(foe: Foe): number {
  if (foe.kind === 'unit') return foe.unit.id;
  return foe.kind === 'citizen' ? foe.citizen.id : foe.building.id;
}

/** Die Figur hinter dem Ziel oder null bei einem Gebäude. */
export const figureOf = (foe: Foe): TilePos | null => (
  foe.kind === 'building' ? null : foe.kind === 'unit' ? foe.unit : foe.citizen
);

export interface NewUnit { unitId: string; realmId: number; at: TilePos; inside?: number }

/** Neue Einheit im Zustand der Welt. Das Militär übernimmt sie im nächsten Schritt. */
export function createUnit({ state, rng, nextId }: SimContext, { unitId, realmId, at, inside }: NewUnit): UnitState {
  const { nation, hp } = unitDef(unitId);
  const used = new Set(state.units.map(({ name }) => name));
  let index = Math.floor(rng() * NAME_POOL);
  for (let i = 0; i < NAME_POOL && used.has(citizenName(nation, index)); i += 1) index = (index + 1) % NAME_POOL;
  const unit: UnitState = {
    id: nextId(), unitId, nation, realmId, name: citizenName(nation, index),
    x: at.x, y: at.y, prevX: at.x, prevY: at.y, dirX: 0, dirY: 1, moving: false,
    hp, maxHp: hp, experience: 0, star: 'none', order: null, activity: 'idle', inside: inside ?? null,
  };
  state.units.push(unit);
  return unit;
}

export function enlist(unit: UnitState, post: number, fort: BuildingState | null, rng: () => number): Soldier {
  const def = unitDef(unit.unitId);
  return {
    figure: unit, unit, def, post, fort,
    laneX: (rng() * 2 - 1) * LANE_OFFSET, laneY: (rng() * 2 - 1) * LANE_OFFSET,
    destination: -1, path: [], step: 0, stampedTile: post, pace: paceOf(def.speed),
    rally: -1, holding: false, foe: null, stand: -1, standFor: -1, crowded: false, cooldown: 0, searchIn: rng() * 0.4, standIn: 0,
    foughtAt: -Infinity, avoid: null,
  };
}

/** Schrittfaktor für eine Geschwindigkeit in Kacheln je Sekunde. */
export const paceOf = (speed: number): number => speed / WALK_SPEED;

export const isFlying = ({ def }: Soldier): boolean => def.role === 'flyer';
