import type { GameController, PlacementCheck } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { ENTRANCE, FOUNDING_PRICE, placementHint } from './buildContent';
import { el, iconButton, setAttr, setHidden, setText, setTip, setTipFacts, textButton, type HudPart } from './dom';
import type { Feedback } from './Feedback';
import { isMac } from './hotkeys';
import { icon } from './icons';
import { REFUSALS } from './messages';
import { createKeyCaps } from './Tooltip';

/** Weiter bewegt gilt ein Druck als Ziehen, nicht als Klick. */
const CLICK_SLOP = 6;

/** Hinweiszeile im Baumodus. Ein Klick auf einen unmöglichen Platz bekommt seine Antwort direkt am Zeiger. */
export function createPlacementHint(root: HTMLElement, game: GameController, feedback: Feedback): HudPart {
  const element = el('section', 'hud-card hud-placing');
  element.setAttribute('aria-label', 'Bauplatz wählen');
  const crest = el('span', 'hud-crest');
  crest.append(icon('hammer'));
  const title = el('strong');
  const hint = el('span', 'hud-placing-hint');
  hint.setAttribute('role', 'status');
  const text = el('div', 'hud-placing-text');
  text.append(title, hint);
  const again = el('span', 'hud-placing-key');
  again.append(el('kbd', '', isMac() ? '⇧' : 'Umschalt'), ' weiterbauen');
  const stop = el('span', 'hud-placing-key');
  stop.append(createKeyCaps('cancel'), ' oder Rechtsklick beendet');
  const cancel = iconButton('close', 'Bauen abbrechen', () => game.cancelPlacement(), 'cancel');
  const price = el('span', 'hud-placing-price');
  text.append(price);
  const turn = textButton('turn', 'Drehen', 'hud-quiet hud-turn', () => game.turnPlacement());
  const entrance = el('small');
  turn.append(createKeyCaps('turn'), entrance);
  setTip(turn, 'Haus drehen');
  setTipFacts(turn, ['Drehen: Eingang vorne links oder vorne rechts.', 'Das gilt auch für die nächsten Häuser.']);
  element.append(crest, text, turn, again, stop, cancel);
  const touch = window.matchMedia('(pointer: coarse)');
  const countBuildings = (): number => (
    citiesOf(game.state, game.realm.id).reduce((sum, { buildings }) => sum + buildings.length, 0)
  );

  const show = (check: PlacementCheck | null): void => {
    setHidden(element, check === null);
    if (!check) return;
    const isFounding = check.founderId !== null;
    setText(title, isFounding ? 'Neue Stadt gründen' : BUILDINGS[check.type].names[check.nation]);
    setText(hint, placementHint(check, touch.matches));
    setText(price, `Nimmt mit: ${FOUNDING_PRICE}`);
    setHidden(price, !isFounding);
    setText(entrance, ENTRANCE[check.facing]);
    setAttr(turn, 'aria-label', `Haus drehen. ${ENTRANCE[check.facing]}`);
    setHidden(again, isFounding);
    setAttr(element, 'data-ok', String(check.problems.length === 0));
  };
  show(game.placement);

  let press: { x: number; y: number; buildings: number } | null = null;
  const abort = new AbortController();
  const { signal } = abort;
  window.addEventListener('pointerdown', (event) => {
    const world = event.target instanceof Node && !root.contains(event.target);
    if (event.button === 0) feedback.hide();
    press = world && event.button === 0 && event.pointerType !== 'touch' && game.placement
      ? { x: event.clientX, y: event.clientY, buildings: countBuildings() }
      : null;
  }, { signal, capture: true });
  window.addEventListener('pointerup', ({ clientX: x, clientY: y, button }) => {
    const started = press;
    if (button !== 0) return;
    press = null;
    if (!started || Math.hypot(x - started.x, y - started.y) > CLICK_SLOP) return;
    // Erst nach der Engine prüfen: Sie bewertet den Platz beim Loslassen neu.
    window.setTimeout(() => {
      const [problem] = game.placement?.problems ?? [];
      const built = countBuildings() > started.buildings;
      if (problem && !built) feedback.atPointer({ x, y }, REFUSALS[problem]);
    }, 0);
  }, { signal, capture: true });

  const offs = [game.on('placementChanged', ({ check }) => show(check))];
  return {
    element,
    update: () => undefined,
    destroy() {
      abort.abort();
      for (const off of offs) off();
    },
  };
}
