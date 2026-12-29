import type { CommandResult } from '../core/contracts';
import { el, setHidden, setText, type HudPart } from './dom';
import { icon } from './icons';
import { REFUSALS, type Tone } from './messages';
import { placeAbove, type Box, type Spot } from './placement';

const LIFETIME_SECONDS = 3.5;
const GAP = 12;

/** Kurze Antwort genau dort, wo gerade geklickt wurde. */
export interface Feedback extends HudPart {
  readonly isOpen: boolean;
  atPointer(spot: Spot, text: string, tone?: Tone): void;
  atControl(control: HTMLElement, text: string, tone?: Tone): void;
  /** Zeigt eine Ablehnung am Bedienelement. Liefert, ob der Befehl angenommen wurde. */
  accept(result: CommandResult, control: HTMLElement): boolean;
  hide(): void;
}

export function createFeedback(root: HTMLElement): Feedback {
  const element = el('div', 'hud-answer');
  element.setAttribute('role', 'status');
  const text = el('span');
  element.append(icon('warn'), icon('info'), text);
  element.hidden = true;
  let left = 0;
  let anchor: HTMLElement | null = null;

  const hide = (): void => {
    left = 0;
    anchor = null;
    setHidden(element, true);
  };
  const show = (box: Box, message: string, tone: Tone): void => {
    element.dataset.tone = tone;
    setText(text, message);
    setHidden(element, true);
    setHidden(element, false);
    const size = { width: element.offsetWidth, height: element.offsetHeight };
    const spot = placeAbove(box, size, { width: window.innerWidth, height: window.innerHeight }, GAP);
    element.style.translate = `${Math.round(spot.x)}px ${Math.round(spot.y)}px`;
    left = LIFETIME_SECONDS;
  };
  const atControl = (control: HTMLElement, message: string, tone: Tone = 'warn'): void => {
    show(control.getBoundingClientRect(), message, tone);
    anchor = control;
  };

  const abort = new AbortController();
  const { signal } = abort;
  // Wer schon das nächste Bedienelement ansteuert, will dessen Erklärung sehen.
  root.addEventListener('pointerover', (event) => {
    const next = event.target instanceof Element ? event.target.closest('[data-tip]') : null;
    if (anchor && next && next !== anchor) hide();
  }, { signal });
  window.addEventListener('resize', hide, { signal });

  return {
    element,
    get isOpen() { return left > 0; },
    atPointer({ x, y }, message, tone = 'warn') {
      show({ left: x, right: x, top: y, bottom: y }, message, tone);
      anchor = null;
    },
    atControl,
    accept(result, control) {
      if (result.ok) {
        if (left > 0) hide();
        return true;
      }
      atControl(control, REFUSALS[result.reason]);
      return false;
    },
    hide,
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0 || (anchor && !anchor.isConnected)) hide();
    },
    destroy: () => abort.abort(),
  };
}
