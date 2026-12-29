import type { BuildingId, SettlementState, TechId, Wish } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import type { CityView } from './cityView';
import type { StoredGood } from './economyContent';

/** Wohin ein Hinweis führt. */
export type Lead =
  | { to: 'research'; tech?: TechId }
  | { to: 'build'; type?: BuildingId }
  | { to: 'building' | 'citizen'; id: number }
  /** `troops` wählt alle eigenen Einheiten. */
  | { to: 'school' | 'hall' | 'overview' | 'neighbours' | 'troops' }
  | { to: 'resource'; id: StoredGood }
  /** Erst beim Klick entscheidet sich, ob Forschen, Bauen oder Einteilen hilft. */
  | { to: 'wish'; wish: Wish };

export type Navigate = (lead: Lead) => void;

export const buildingForWish = (wish: Wish): BuildingId => (wish === 'luxury' ? 'luxuryFactory' : wish);

/** Nächster Schritt zu einem Gebäude: ein vorhandenes öffnen, sonst bauen, sonst erforschen. */
export function leadToBuilding(view: CityView, type: BuildingId): Lead {
  const existing = view.city.buildings.find((building) => building.type === type);
  return existing ? { to: 'building', id: existing.id } : leadToMore(view, type);
}

/** Weg zu einem weiteren Gebäude dieser Art. */
export function leadToMore({ realm }: CityView, type: BuildingId): Lead {
  const { requiresTech } = BUILDINGS[type];
  return requiresTech && !knows(realm, requiresTech) ? { to: 'research', tech: requiresTech } : { to: 'build', type };
}

/** Fertiges Gebäude dieser Art in der Stadt, sonst null. */
export const finished = ({ buildings }: SettlementState, type: BuildingId): number | null => (
  buildings.find((building) => building.type === type && building.status !== 'site')?.id ?? null
);
