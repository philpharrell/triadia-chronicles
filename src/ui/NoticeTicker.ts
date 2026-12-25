import type { GameController, GameEvents } from '../core/contracts';
import { el, setTip, type HudPart } from './dom';
import { icon } from './icons';

const MAX_NOTICES = 3;
const LIFETIME_SECONDS = 7;

type Notice = GameEvents['notice'];

export interface NoticeTicker extends HudPart {
  push(notice: Notice): void;
}

export function createNoticeTicker(game: GameController): NoticeTicker {
  const element = el('div', 'hud-notices');
  element.setAttribute('role', 'log');
  element.setAttribute('aria-live', 'polite');
  element.setAttribute('aria-label', 'Meldungen');
  let entries: { text: string; button: HTMLButtonElement; left: number }[] = [];

  const remove = (button: HTMLButtonElement): void => {
    entries = entries.filter((entry) => entry.button !== button);
    button.remove();
  };

  const push = ({ text, at, tone }: Notice): void => {
    const known = entries.find((entry) => entry.text === text);
    if (known) remove(known.button);
    const button = el('button', `hud-notice is-${tone}`);
    button.type = 'button';
    button.append(icon(at ? 'target' : 'banner'), el('span', '', text));
    setTip(button, at ? 'Zum Ort springen' : 'Meldung schließen');
    button.addEventListener('click', () => {
      if (at) game.camera.focus(at);
      remove(button);
    });
    element.prepend(button);
    entries.unshift({ text, button, left: LIFETIME_SECONDS });
    for (const old of entries.slice(MAX_NOTICES)) remove(old.button);
  };

  const offs = [
    game.on('notice', push),
    game.on('stateReplaced', () => { for (const entry of [...entries]) remove(entry.button); }),
  ];

  return {
    element,
    push,
    update(dt) {
      for (const entry of [...entries]) {
        if (document.activeElement === entry.button) continue;
        entry.left -= dt;
        if (entry.left <= 0) remove(entry.button);
      }
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
