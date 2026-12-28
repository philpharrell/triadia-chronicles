/** Wachstum der Beete und Überfälle durch Wildtiere. */
import type { BuildingState, SettlementState, SimContext, SimSystem } from '../core/contracts';
import { NATIONS } from '../data/nations';
import type { Announcer } from './Announcer';
import { isProtected } from './protection';
import { RAID_AFTERMATH_SECONDS } from './wildlife/WildlifeSystem';

/** Ein bepflanztes Beet reift ohne Pflege in dieser Zeit, solange der Betreiber da ist. */
export const GROW_SECONDS = 140;
/** So oft kann eine ungeschützte Plantage Tiere anlocken. */
export const RAID_CHECK_SECONDS = 25;
export const RAID_CHANCE = 0.15;
/** Erst Beete mit zusammen so viel Wachstum riechen verlockend. */
export const TEMPTING_GROWTH = 1;
export const MAX_RAIDERS = 3;

export const isGrowing = (plantation: BuildingState): boolean => (
  plantation.status !== 'site' && !plantation.paused && plantation.operatorPresent
);

export const isTempting = (beds: readonly number[]): boolean => (
  beds.reduce((sum, growth) => sum + growth, 0) >= TEMPTING_GROWTH
);

/** Beet mit dem höchsten Wachstum, denn Reifes schmeckt am besten. -1, wenn alles leer ist. */
export function tastiestBed(beds: readonly number[]): number {
  let best = -1;
  beds.forEach((growth, bed) => {
    if (growth > 0 && (best === -1 || growth > (beds[best] ?? 0))) best = bed;
  });
  return best;
}

export class PlantationSystem implements SimSystem {
  /** Sekunden bis zur nächsten Prüfung je Plantage. */
  private readonly lureTimers = new Map<number, number>();

  constructor(
    private readonly context: SimContext,
    private readonly settlement: SettlementState,
    private readonly announcer: Announcer,
    private readonly sendRaid: (plantation: BuildingState, count: number) => number,
  ) {}

  tick(dt: number): void {
    const { buildings } = this.settlement;
    for (const building of buildings) {
      if (building.beds.length === 0) continue;
      if (isGrowing(building)) this.grow(building, dt);
      this.lure(building, dt);
    }
    if (this.lureTimers.size > buildings.length) this.forgetDemolished(buildings);
  }

  /** Ein Tier frisst ein Beet leer. */
  bite(plantation: BuildingState): void {
    const bed = tastiestBed(plantation.beds);
    if (bed === -1) return;
    plantation.beds[bed] = 0;
    plantation.raidedUntil = this.context.state.clock.seconds + RAID_AFTERMATH_SECONDS;
    this.announcer.repeat(`raid-${plantation.id}`, { kind: 'animalsEating', at: { ...plantation.door } });
  }

  private grow(plantation: BuildingState, dt: number): void {
    const { beds } = plantation;
    for (let bed = 0; bed < beds.length; bed += 1) {
      const growth = beds[bed] ?? 0;
      if (growth > 0 && growth < 1) beds[bed] = Math.min(1, growth + (dt * NATIONS[plantation.nation].bonus.crops) / GROW_SECONDS);
    }
  }

  private lure(plantation: BuildingState, dt: number): void {
    const { state, rng } = this.context;
    const timer = (this.lureTimers.get(plantation.id) ?? RAID_CHECK_SECONDS) - dt;
    if (timer > 0) {
      this.lureTimers.set(plantation.id, timer);
      return;
    }
    this.lureTimers.set(plantation.id, RAID_CHECK_SECONDS);
    if (!isTempting(plantation.beds) || isProtected(state, plantation) || rng() >= RAID_CHANCE) return;
    this.sendRaid(plantation, 1 + Math.floor(rng() * MAX_RAIDERS));
  }

  private forgetDemolished(buildings: readonly BuildingState[]): void {
    for (const id of this.lureTimers.keys()) {
      if (!buildings.some((building) => building.id === id)) this.lureTimers.delete(id);
    }
  }
}
