import type { CitizenState, GameController, RealmState, SettlementState, SimState } from '../core/contracts';
import { cityOfBuilding, playerRealm, realmOf } from '../core/realm';

/** Eine Stadt mit allem, was die Texte des HUD über sie wissen müssen. */
export interface CityView {
  readonly state: SimState;
  /** Kasse und Forschung, gemeinsam für alle Städte des Reichs. */
  readonly realm: RealmState;
  readonly city: SettlementState;
  /** Nur die Bürger dieser Stadt. */
  readonly citizens: readonly CitizenState[];
}

export function viewOfCity(state: SimState, city: SettlementState): CityView {
  return { state, city, realm: realmOf(state, city), citizens: state.citizens.filter(({ cityId }) => cityId === city.id) };
}

/** Die Stadt, die das HUD gerade zeigt. */
export const activeView = ({ state, city }: Pick<GameController, 'state' | 'city'>): CityView => viewOfCity(state, city);

/** Die Stadt, zu der ein Gebäude gehört. */
export function viewOfBuilding(state: SimState, buildingId: number): CityView | null {
  const city = cityOfBuilding(state, buildingId);
  return city && viewOfCity(state, city);
}

export const playerNation = (state: SimState): RealmState['nation'] => playerRealm(state).nation;
