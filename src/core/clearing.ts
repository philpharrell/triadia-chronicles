/** Bäume und Felsen, die der Spieler weghaben will. Beerensträucher bleiben, von ihnen lebt die Stadt. */
import type { PlacementCheck, PlacementProblem, ProfessionId, RealmState, ResourceNode, SimState } from './contracts';
import { citiesOf } from './realm';
import { tileIndex } from './torus';

/** Daran scheitert nur dieser Augenblick, der Platz selbst taugt. */
const PASSING: ReadonlySet<PlacementProblem> = new Set(['nodes', 'cityLimit', 'supplies', 'gold']);

export const canClear = ({ kind }: Pick<ResourceNode, 'kind'>): boolean => kind !== 'berries';

/** Wer sich darum kümmert. */
export const clearerOf = ({ good }: Pick<ResourceNode, 'good'>): ProfessionId => (good === 'wood' ? 'woodcutter' : 'stonemason');

export const isMarked = (state: SimState, realm: RealmState, nodeId: number): boolean =>
  citiesOf(state, realm.id).some(({ clearing }) => clearing.includes(nodeId));

/** Was auf der Grundfläche weg muss, damit hier gebaut werden kann. Leer, wenn noch etwas anderes im Weg ist. */
export function clearableUnder({ map }: SimState, { tiles, problems }: Pick<PlacementCheck, 'tiles' | 'problems'>): ResourceNode[] {
  if (!problems.includes('nodes') || !problems.every((problem) => PASSING.has(problem))) return [];
  const nodes = tiles.flatMap(({ x, y }) => map.nodes.get(map.nodeAt[tileIndex(map, x, y)] ?? -1) ?? []);
  return nodes.every(canClear) ? nodes : [];
}
