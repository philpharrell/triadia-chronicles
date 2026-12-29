import type { CrowdKind, PointTarget, Selection, SimState, TilePos } from './contracts';
import { buildingById, cityById, cityOfBuilding, playerRealm } from './realm';
import { torusDistance } from './torus';

export function selectedCitizens(selection: Selection | null): readonly number[] {
  if (selection?.kind === 'citizens') return selection.ids;
  return selection?.kind === 'citizen' ? [selection.id] : [];
}

export function selectedUnits(selection: Selection | null): readonly number[] {
  if (selection?.kind === 'units') return selection.ids;
  return selection?.kind === 'unit' ? [selection.id] : [];
}

export const selectedCrowd = (selection: Selection | null, kind: CrowdKind): readonly number[] => (
  kind === 'unit' ? selectedUnits(selection) : selectedCitizens(selection)
);

export function groupSelection(kind: CrowdKind, ids: readonly number[]): Selection | null {
  const [first] = ids;
  if (first === undefined) return null;
  return ids.length === 1 ? { kind, id: first } : { kind: kind === 'unit' ? 'units' : 'citizens', ids };
}

export const isOwnCitizen = (state: SimState, id: number): boolean => {
  const citizen = state.citizens.find((entry) => entry.id === id);
  return citizen !== undefined && cityById(state, citizen.cityId)?.realmId === playerRealm(state).id;
};

export const isOwnUnit = (state: SimState, id: number): boolean => (
  state.units.some((unit) => unit.id === id && unit.realmId === playerRealm(state).id)
);

/** Stelle auf der Karte oder null, wenn es das Ziel nicht mehr gibt. */
export function targetPosition(state: SimState, target: PointTarget): TilePos | null {
  switch (target.kind) {
    case 'tile': return { x: target.x + 0.5, y: target.y + 0.5 };
    case 'node': return state.map.nodes.get(target.id) ?? null;
    case 'animal': return state.animals.find((animal) => animal.id === target.id) ?? null;
    case 'citizen': return state.citizens.find((citizen) => citizen.id === target.id) ?? null;
    case 'criminal': return state.criminals.find((criminal) => criminal.id === target.id) ?? null;
    case 'unit': return state.units.find((unit) => unit.id === target.id) ?? null;
    case 'rubble': {
      const rubble = state.rubble.find((entry) => entry.id === target.id);
      return rubble ? { x: rubble.x + 0.5, y: rubble.y + 0.5 } : null;
    }
    case 'building': {
      const building = buildingById(state, target.id);
      return building ? { x: building.door.x + 0.5, y: building.door.y + 0.5 } : null;
    }
  }
}

/** Auswahl ohne inzwischen verschwundene Ziele. Unverändert dasselbe Objekt, wenn nichts fehlt. */
export function livingSelection(state: SimState, selection: Selection | null): Selection | null {
  if (!selection) return null;
  if (selection.kind !== 'citizens' && selection.kind !== 'units') return targetPosition(state, selection) ? selection : null;
  const kind = selection.kind === 'units' ? 'unit' : 'citizen';
  const alive = selection.ids.filter((id) => targetPosition(state, { kind, id }) !== null);
  return alive.length === selection.ids.length ? selection : groupSelection(kind, alive);
}

/** Stadt des ausgewählten Gebäudes, Bürgers oder Kriminellen, sonst null. */
export function cityOfSelection(state: SimState, selection: Selection | null): number | null {
  switch (selection?.kind) {
    case 'building': return cityOfBuilding(state, selection.id)?.id ?? null;
    case 'citizen': case 'citizens': {
      const [first] = selectedCitizens(selection);
      return state.citizens.find(({ id }) => id === first)?.cityId ?? null;
    }
    case 'criminal': return state.criminals.find(({ id }) => id === selection.id)?.cityId ?? null;
    default: return null;
  }
}

/** Alle genannten Bürger sitzen gerade im Unterricht. */
export function allInClass(state: SimState, ids: readonly number[]): boolean {
  return ids.length > 0 && ids.every((id) => state.citizens.some((citizen) => citizen.id === id && citizen.task === 'learn'));
}

/** Nächster eigener Bürger, der einen Befehl annehmen kann: nicht im Unterricht, verwundet oder auf dem Schulweg. */
export function nearestCitizen(state: SimState, at: TilePos): number | null {
  const player = playerRealm(state).id;
  const own = new Set(state.cities.filter(({ realmId }) => realmId === player).map(({ id }) => id));
  let best: number | null = null;
  let bestDistance = Infinity;
  for (const citizen of state.citizens) {
    if (!own.has(citizen.cityId) || citizen.task === 'learn' || citizen.task === 'toSchool' || citizen.task === 'recover') continue;
    const distance = torusDistance(state.map, citizen, at);
    if (distance < bestDistance) {
      best = citizen.id;
      bestDistance = distance;
    }
  }
  return best;
}
