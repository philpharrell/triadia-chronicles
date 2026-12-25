/** Alles, was Aufgaben brauchen, an einer Stelle. */
import type { CityService, SimContext, SimState } from '../core/contracts';
import type { Announcer } from '../economy/Announcer';
import type { NodeSystem } from '../economy/NodeSystem';
import type { Storage } from '../economy/Storage';
import type { WildlifeSystem } from '../economy/wildlife/WildlifeSystem';
import type { Claims } from './claims';
import type { Navigator } from './navigation';
import type { Places } from './places';
import type { Town } from './town';

export interface Services {
  readonly context: SimContext;
  readonly state: SimState;
  readonly city: CityService;
  readonly claims: Claims;
  readonly nav: Navigator;
  readonly town: Town;
  readonly places: Places;
  readonly storage: Storage;
  readonly nodes: NodeSystem;
  readonly wildlife: WildlifeSystem;
  readonly announcer: Announcer;
}

/** Hungersnot halbiert das Arbeitstempo. */
export const FAMINE_WORK_RATE = 0.5;
/** So viel trägt ein Bürger je Gang, Fleisch ausgenommen. */
export const CARRY_LIMIT = 2;

export function workRate(state: SimState): number {
  return state.population.hunger === 'famine' ? FAMINE_WORK_RATE : 1;
}
