import type { PointTarget, Selection, SimState, TilePos } from './contracts';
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
    case 'building': {
      const building = state.settlement.buildings.find((entry) => entry.id === target.id);
      return building ? { x: building.door.x + 0.5, y: building.door.y + 0.5 } : null;
    }
  }
}

export function nearestCitizen(state: SimState, at: TilePos): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;
  for (const citizen of state.citizens) {
    const distance = torusDistance(state.map, citizen, at);
    if (distance < bestDistance) {
      best = citizen.id;
      bestDistance = distance;
    }
  }
  return best;
}
