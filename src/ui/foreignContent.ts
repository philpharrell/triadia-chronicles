/** Gebäude und Bürger der Nachbarvölker. Mehr als das, was man von außen sieht, verrät das HUD nicht. */
import { Fog, type BuildingState, type CitizenState, type SettlementState, type SimState } from '../core/contracts';
import { cityById, playerRealm, realmById, stanceBetween } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import type { Row } from './buildingContent';
import { fogAt } from './fogView';
import type { InspectorModel } from './inspectorContent';
import { STANCE_LABELS } from './labels';

/** Stadt eines Nachbarn oder null, wenn es die eigene ist. */
export function foreignCity(state: SimState, cityId: number | null): SettlementState | null {
  const city = cityById(state, cityId);
  return city && city.realmId !== playerRealm(state).id ? city : null;
}

const belongsTo = (state: SimState, realmId: number): string => {
  const realm = realmById(state, realmId);
  return realm ? `Gehört den ${NATIONS[realm.nation].name.replace(/er$/, 'ern')}` : 'Gehört einem Nachbarvolk';
};

const relationRow = (state: SimState, realmId: number): Row => ({
  label: 'Verhältnis', value: STANCE_LABELS[stanceBetween(state, playerRealm(state).id, realmId)],
});

/** Kurzfassung für den Hinweis unter dem Zeiger. */
export const foreignFacts = (state: SimState, realmId: number): string[] => (
  [belongsTo(state, realmId), `Verhältnis: ${relationRow(state, realmId).value}`]
);

export function describeForeignBuilding(state: SimState, building: BuildingState, city: SettlementState): InspectorModel {
  const { names, description } = BUILDINGS[building.type];
  const name = names[building.nation];
  const place = { x: building.x + building.size / 2, y: building.y + building.size / 2 };
  const visible = fogAt(state, place) === Fog.Visible;
  return {
    title: building.type === 'townHall' ? `${name} von ${city.name}` : name,
    subtitle: belongsTo(state, city.realmId),
    description,
    rows: [{ label: 'Stadt', value: city.name }, relationRow(state, city.realmId)],
    meter: visible ? { label: 'Zustand', value: building.maxHp > 0 ? building.hp / building.maxHp : 0 } : null,
    place,
  };
}

export function describeForeignCitizen(state: SimState, citizen: CitizenState, city: SettlementState): InspectorModel {
  const visible = fogAt(state, citizen) === Fog.Visible;
  return {
    title: citizen.name,
    subtitle: `${PROFESSIONS[citizen.profession].name} aus ${city.name}`,
    description: visible ? `${belongsTo(state, city.realmId).replace('Gehört den', 'Gehört zu den')}. Bürger werden nie angegriffen.` : 'Im Nebel verschwunden.',
    rows: [relationRow(state, city.realmId)],
    meter: null,
    place: visible ? citizen : null,
  };
}
