import type { CrowdKind, Selection, SimState, TilePos } from '../core/contracts';
import { selectedCitizens } from '../core/selection';
import { wrap, wrapDelta } from '../core/torus';
import type { CityView } from './cityView';
import { describeSelection } from './inspectorContent';

/** Mitte einer Gruppe, auch wenn sie über die Kartennaht verteilt steht. */
export function groupCentre({ map, citizens, units }: SimState, kind: CrowdKind, ids: readonly number[]): TilePos | null {
  const crowd: readonly (TilePos & { id: number })[] = kind === 'unit' ? units : citizens;
  const members = crowd.filter(({ id }) => ids.includes(id));
  const [first] = members;
  if (!first) return null;
  let dx = 0;
  let dy = 0;
  for (const member of members) {
    dx += wrapDelta(first.x, member.x, map.width);
    dy += wrapDelta(first.y, member.y, map.height);
  }
  return { x: wrap(first.x + dx / members.length, map.width), y: wrap(first.y + dy / members.length, map.height) };
}

/** Ort der Auswahl für die Kamera, null wenn er gerade nicht bekannt ist. */
export function selectionPlace(state: SimState, selection: Selection | null): TilePos | null {
  if (!selection) return null;
  if (selection.kind === 'citizens') return groupCentre(state, 'citizen', selection.ids);
  if (selection.kind === 'units') return groupCentre(state, 'unit', selection.ids);
  return describeSelection(state, selection)?.place ?? null;
}

/** Id des nächsten (step 1) oder vorigen (step -1) Bürgers in fester Reihenfolge. */
export function neighbourCitizen({ citizens }: Pick<CityView, 'citizens'>, selection: Selection | null, step: 1 | -1): number | null {
  const [current] = selectedCitizens(selection);
  const index = citizens.findIndex(({ id }) => id === current);
  const next = index === -1 ? (step === 1 ? 0 : citizens.length - 1) : (index + step + citizens.length) % citizens.length;
  return citizens[next]?.id ?? null;
}
