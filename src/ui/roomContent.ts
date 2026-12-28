/** Rat zum Bauen hilft nur, wenn dafür noch Platz ist. */
import type { BuildingId } from '../core/contracts';
import type { CityView } from './cityView';
import { buildingForWish, leadToBuilding, type Lead } from './leads';
import type { NextStep } from './moodContent';
import { missingTechFor } from './unlockContent';

const NO_ROOM = 'In deiner Stadt ist kein Platz mehr zum Bauen. ';

/** Was der Rat bauen lassen will, sonst null. */
function plannedBuilding(view: CityView, lead: Lead): BuildingId | null {
  const target = lead.to === 'wish' ? leadToBuilding(view, buildingForWish(lead.wish)) : lead;
  return target.to === 'build' ? target.type ?? 'smallHouse' : null;
}

function describeNoRoom({ realm }: CityView): NextStep {
  const text = missingTechFor(realm, 'watchtower')
    ? `${NO_ROOM}Holzfäller schaffen mit der Zeit Platz. Du kannst auch ein Gebäude abreißen.`
    : `${NO_ROOM}Fälle Bäume, erkunde mit einem Späher die Umgebung oder gründe eine zweite Stadt.`;
  return { text, lead: { to: 'hall' }, urgent: false };
}

/** Ersetzt alle Ratschläge, für die der Platz fehlt, durch einen einzigen Hinweis darauf. */
export function withRoom(view: CityView, steps: readonly NextStep[], hasRoom: (type: BuildingId) => boolean): NextStep[] {
  const possible = steps.filter(({ lead }) => {
    const type = plannedBuilding(view, lead);
    return type === null || hasRoom(type);
  });
  return possible.length === steps.length ? possible : [describeNoRoom(view), ...possible];
}
