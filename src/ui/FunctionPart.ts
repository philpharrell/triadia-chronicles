import type { BuildingState, GameController } from '../core/contracts';
import { activeView } from './cityView';
import { el, part, setHidden, setText, setTip, setTipFacts, textButton } from './dom';
import { functionLink, functionStatus, type FunctionLink } from './functionContent';
import { icon } from './icons';
import type { Navigate } from './leads';
import { createRowList } from './RowList';
import { createKeyCaps } from './Tooltip';

/** Der auffälligste Knopf im Gebäudemenü: Er öffnet, wofür das Gebäude da ist, und nennt die Taste dafür. */
export function createFunctionButton(game: GameController, navigate: Navigate): { button: HTMLElement; show(building: BuildingState | null): void } {
  let link: FunctionLink | null = null;
  const button = textButton('flask', '', 'hud-wide hud-function', () => { if (link) navigate(link.lead); });
  const label = button.querySelector('span') ?? button;
  let shown = '';
  return {
    button,
    show(building) {
      link = building && functionLink(activeView(game), building);
      setHidden(button, link === null);
      if (!link || shown === link.label) return;
      shown = link.label;
      setText(label, link.label);
      button.firstElementChild?.replaceWith(icon(link.icon));
      button.querySelector('.hud-keys')?.remove();
      for (const name of ['data-tip-action', 'aria-keyshortcuts']) button.removeAttribute(name);
      if (link.action) button.append(createKeyCaps(link.action));
      setTip(button, link.label, link.action ?? undefined);
      setTipFacts(button, [link.fact]);
    },
  };
}

/** Stand der Aufgabe, etwa was gerade erforscht wird. */
export function createFunctionPart(game: GameController): { element: HTMLElement; show(building: BuildingState): boolean } {
  const rows = createRowList(game);
  const hint = el('p', 'hud-hint');
  const element = part('', 'hud-part-function', rows.element, hint);
  const title = element.querySelector<HTMLElement>('.hud-heading') ?? element;
  return {
    element,
    show(building) {
      const status = functionStatus(activeView(game), building);
      if (!status) return false;
      setText(title, status.title);
      rows.show(status.rows);
      setText(hint, status.hint);
      setHidden(hint, status.hint === '');
      return true;
    },
  };
}
