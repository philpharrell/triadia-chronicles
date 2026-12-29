import type { BuildingState, GameController } from '../core/contracts';
import { el, part, setHidden, setText, setTip, setTipFacts, textButton } from './dom';
import type { Feedback } from './Feedback';
import { createLines } from './lines';
import { describeGarrison, type GarrisonModel } from './musterContent';

export interface OutpostPanel { readonly element: HTMLElement; show(building: BuildingState): void }

/** Besatzung eines Außenpostens. */
export function createOutpostPanel(game: GameController, feedback: Feedback): OutpostPanel {
  let current: BuildingState | null = null;
  const count = el('p', 'hud-garrison-count');
  const units = createLines<GarrisonModel['units'][number]>('ul', 'hud-garrison', () => {
    const element = el('li');
    const name = el('button', 'hud-link');
    name.type = 'button';
    setTip(name, 'Einheit auswählen');
    const detail = el('small');
    let id = -1;
    name.addEventListener('click', () => game.select({ kind: 'unit', id }));
    element.append(name, detail);
    return {
      element,
      show(unit) {
        ({ id } = unit);
        setText(name, unit.name);
        setText(detail, unit.detail);
      },
    };
  });
  const hint = el('p', 'hud-hint');
  const leave = textButton('up', 'Alle herausschicken', 'hud-quiet', () => {
    if (current && feedback.accept(game.vacate(current.id), leave)) show(current);
  });
  setTip(leave, 'Besatzung herausschicken');
  setTipFacts(leave, ['Sie stellt sich vor den Eingang und nimmt dort Befehle an.']);

  const show = (building: BuildingState): void => {
    current = building;
    const model = describeGarrison(game.state, building);
    setText(count, model.title);
    units.show(model.units);
    setText(hint, model.hint);
    setHidden(leave, model.units.length === 0);
  };
  return { element: part('Besatzung', 'hud-part-garrison', count, units.element, hint, leave), show };
}
