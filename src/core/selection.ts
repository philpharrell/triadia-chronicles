import type { PointTarget, Selection, SimState, TilePos } from './contracts';
import { buildingById, cityOfBuilding } from './realm';
import { torusDistance } from './torus';

export function selectedCitizens(selection: Selection | null): readonly number[] {
  if (selection?.kind === 'citizens') return selection.ids;
  return selection?.kind === 'citizen' ? [selection.id] : [];
}

export function groupSelection(ids: readonly number[]): Selection | null {
  const [first] = ids;
  if (first === undefined) return null;
  return ids.length === 1 ? { kind: 'citizen', id: first } : { kind: 'citizens', ids };
}

/** Stelle auf der Karte oder null, wenn es das Ziel nicht mehr gibt. */
export function targetPosition(state: SimState, target: PointTarget): TilePos | null {
  switch (target.kind) {
    case 'tile': return { x: target.x + 0.5, y: target.y + 0.5 };
    case 'node': return state.map.nodes.get(target.id) ?? null;
    case 'animal': return state.animals.find((animal) => animal.id === target.id) ?? null;
    case 'citizen': return state.citizens.find((citizen) => citizen.id === target.id) ?? null;
    case 'criminal': return state.criminals.find((criminal) => criminal.id === target.id) ?? null;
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
  if (selection.kind !== 'citizens') return targetPosition(state, selection) ? selection : null;
  const alive = selection.ids.filter((id) => state.citizens.some((citizen) => citizen.id === id));
  return alive.length === selection.ids.length ? selection : groupSelection(alive);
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

/** Nächster Bürger, der einen Befehl annehmen kann: nicht im Unterricht und nicht auf dem Schulweg. */
export function nearestCitizen(state: SimState, at: TilePos): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  for (const citizen of state.citizens) {
    if (citizen.task === 'learn' || citizen.task === 'toSchool') continue;
    const distance = torusDistance(state.map, citizen, at);
    if (distance < bestDistance) {
      best = citizen.id;
      bestDistance = distance;
    }
  }
  return best;
}
