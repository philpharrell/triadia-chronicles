import { artPicture } from '../assets/artRegistry';
import type { GameController } from '../core/contracts';
import { el, setHidden, setText, textButton, type HudPart } from './dom';
import { describeEnd } from './endContent';

export interface EndScreen extends HudPart {
  readonly isOpen: boolean;
  /** Schließt das Fenster und lässt die Welt weiterlaufen. */
  close(): void;
}

/** Ruhiges Schlussfenster nach Sieg oder Niederlage. */
export function createEndScreen(game: GameController): EndScreen {
  const element = el('div', 'hud-end');
  element.hidden = true;
  const card = el('section', 'hud-card hud-end-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  const picture = el('div', 'hud-end-picture');
  const title = el('h2', 'hud-title');
  const text = el('p');
  const hide = (): void => setHidden(element, true);
  const close = (): void => {
    if (element.hidden) return;
    hide();
    game.setSpeed(1);
  };
  const again = textButton('world', 'Neue Welt', 'hud-wide', () => {
    hide();
    game.newWorld();
  });
  const look = textButton('play', 'Weiter ansehen', 'hud-quiet', close);
  const buttons = el('div', 'hud-question-buttons');
  buttons.append(again, look);
  const body = el('div', 'hud-end-body');
  body.append(title, text, buttons);
  card.append(picture, body);
  element.append(card);

  const offs = [
    game.on('gameOver', ({ won }) => {
      const model = describeEnd(game.state, won);
      setText(title, model.title);
      setText(text, model.text);
      card.setAttribute('aria-label', model.title);
      picture.replaceChildren(artPicture('evening', 'hud-end-art'));
      setHidden(element, false);
      again.focus({ preventScroll: true });
    }),
    game.on('stateReplaced', hide),
  ];
  return {
    element,
    get isOpen() { return !element.hidden; },
    close,
    update: () => undefined,
    destroy: () => offs.forEach((off) => off()),
  };
}
