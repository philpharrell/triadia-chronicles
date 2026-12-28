/** Alles, was Aufgaben brauchen, an einer Stelle. Jede Stadt hat ihr eigenes Bündel. */
import type { CityService, MilitaryService, RealmState, SettlementState, SimContext, SimState } from '../core/contracts';
import type { Announcer } from '../economy/Announcer';
import type { BerryPatch } from '../economy/BerryPatch';
import type { CrimeSystem } from '../economy/crime/CrimeSystem';
import type { NodeSystem } from '../economy/NodeSystem';
import type { Storage } from '../economy/Storage';
import type { WildlifeSystem } from '../economy/wildlife/WildlifeSystem';
import type { Alarm } from './Alarm';
import type { Claims } from './claims';
import type { Home } from './home';
import type { Navigator } from './navigation';
import type { Places } from './places';
import type { Town } from './town';

/** Gilt für die ganze Karte. */
export interface SharedServices {
  readonly context: SimContext;
  readonly state: SimState;
  readonly city: CityService;
  readonly claims: Claims;
  readonly nav: Navigator;
  readonly places: Places;
  readonly nodes: NodeSystem;
  readonly wildlife: WildlifeSystem;
  readonly crime: CrimeSystem;
  readonly military: Pick<MilitaryService, 'threats' | 'strike'>;
  /** Alle Städte aller Reiche. */
  readonly homes: readonly Home[];
}

/** Gilt nur für eine Stadt. */
export interface Services extends SharedServices {
  readonly settlement: SettlementState;
  readonly realm: RealmState;
  readonly town: Town;
  readonly storage: Storage;
  readonly berries: BerryPatch;
  readonly announcer: Announcer;
  readonly alarm: Alarm;
}

/** So viel trägt ein Bürger je Gang, Fleisch ausgenommen. */
export const CARRY_LIMIT = 2;

/** Arbeitstempo der Stadt aus Hunger und Motivation, berechnet von src/city. */
export const workRate = ({ settlement }: Services): number => settlement.morale.tempo;
