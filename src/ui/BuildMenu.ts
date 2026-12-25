import type { GameController } from '../core/contracts';
import { BUILD_ICONS, BUILD_MENU, describeBuildOption, type MenuBuilding } from './buildContent';
import { createThrottle, el, iconButton, setAttr, setText, type HudPart } from './dom';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import { REFUSALS } from './messages';

export interface BuildMenu extends HudPart {
  /** Für die Tastatur: Pfeiltasten wechseln die Karte, Eingabe wählt sie. */
  focus(): void;
  refresh(): void;
}

export function createBuildMenu(game: GameController, feedback: Feedback, onClose: () => void): BuildMenu {
  const element = el('section', 'hud-card hud-panel hud-build');
  element.id = 'hud-panel-build';
  element.setAttribute('aria-label', 'Baumenü');
  const header = el('header', 'hud-panel-header');
  header.append(
    el('h2', 'hud-title', 'Bauen'),
    el('p', 'hud-subtitle', 'Gold zahlst du sofort, Holz und Stein bringen Träger aus dem Lager.'),
    iconButton('close', 'Baumenü schließen', onClose, 'cancel'),
  );
  const cards = el('div', 'hud-plans');
  element.append(header, cards);

  const createCard = (type: MenuBuilding): { button: HTMLButtonElement; show(): void } => {
    const button = el('button', 'hud-plan');
    button.type = 'button';
    const crest = el('span', 'hud-crest');
    crest.append(icon(BUILD_ICONS[type]));
    const name = el('strong', 'hud-plan-name');
    const purpose = el('span', 'hud-plan-purpose');
    const cost = el('span', 'hud-plan-cost');
    const note = el('span', 'hud-plan-note');
    const prices = describeBuildOption(game.state, type).cost.map(({ good }) => {
      const price = el('span', 'hud-price');
      const amount = el('b');
      price.append(icon(good), amount);
      cost.append(price);
      return { price, amount };
    });
    button.append(crest, name, purpose, cost, note);
    button.addEventListener('click', () => {
      const { blocked } = describeBuildOption(game.state, type);
      if (blocked) feedback.atControl(button, REFUSALS[blocked]);
      else game.startPlacement(type);
    });
    cards.append(button);
    return {
      button,
      show() {
        const option = describeBuildOption(game.state, type);
        setText(name, option.name);
        setText(purpose, option.purpose);
        setText(note, option.note);
        setAttr(button, 'data-state', option.blocked ? 'blocked' : option.cost.some(({ short }) => short) ? 'later' : 'ready');
        setAttr(button, 'aria-disabled', String(option.blocked !== null));
        option.cost.forEach(({ amount, short }, index) => {
          const entry = prices[index];
          if (!entry) return;
          setText(entry.amount, String(amount));
          setAttr(entry.price, 'data-short', String(short));
        });
      },
    };
  };
  const items = BUILD_MENU.map(createCard);
  const refresh = (): void => items.forEach((item) => item.show());
  refresh();

  cards.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step === undefined) return;
    const index = items.findIndex(({ button }) => button === document.activeElement);
    items[(index + step + items.length) % items.length]?.button.focus();
    // Pfeiltasten gehören hier dem Menü, nicht der Kamera.
    event.preventDefault();
    event.stopPropagation();
  });

  const due = createThrottle(0.25);
  const offs = [game.on('nationChanged', refresh), game.on('stateReplaced', refresh)];
  return {
    element,
    refresh,
    focus: () => items[0]?.button.focus({ preventScroll: true }),
    update: (dt) => { if (due(dt)) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
