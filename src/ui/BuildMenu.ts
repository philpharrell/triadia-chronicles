import type { BuildingId, GameController } from '../core/contracts';
import { BUILD_GROUPS, BUILD_ICONS, describeBuildOption } from './buildContent';
import { activeView } from './cityView';
import { createThrottle, el, iconButton, setAttr, setHidden, setText, setTip, setTipFacts, type HudPart } from './dom';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import type { Navigate } from './leads';
import { REFUSALS } from './messages';

export interface BuildMenu extends HudPart {
  /** Für die Tastatur: Pfeiltasten wechseln die Karte, Eingabe wählt sie. */
  focus(type?: BuildingId): void;
  refresh(): void;
}

interface Card { type: BuildingId; button: HTMLButtonElement; show(): void }

export function createBuildMenu(game: GameController, feedback: Feedback, navigate: Navigate, onClose: () => void): BuildMenu {
  const element = el('section', 'hud-card hud-panel hud-build');
  element.id = 'hud-panel-build';
  element.setAttribute('aria-label', 'Baumenü');
  const header = el('header', 'hud-panel-header');
  header.append(
    el('h2', 'hud-title', 'Bauen'),
    el('p', 'hud-subtitle', 'Gold zahlst du sofort, Holz und Stein bringen Träger aus dem Lager.'),
    iconButton('close', 'Baumenü schließen', onClose, 'cancel'),
  );

  const createCard = (type: BuildingId): Card => {
    const button = el('button', 'hud-plan');
    button.type = 'button';
    const crest = el('span', 'hud-crest');
    crest.append(icon(BUILD_ICONS[type]));
    const name = el('strong', 'hud-plan-name');
    const purpose = el('span', 'hud-plan-purpose');
    const cost = el('span', 'hud-plan-cost');
    const lock = el('span', 'hud-plan-lock');
    const lockText = el('span');
    lock.append(icon('lock'), lockText);
    const prices = describeBuildOption(activeView(game), type).cost.map(({ good }) => {
      const price = el('span', 'hud-price');
      const amount = el('b');
      price.append(icon(good), amount);
      cost.append(price);
      return { price, amount };
    });
    button.append(crest, name, purpose, cost, lock);
    button.addEventListener('click', () => {
      const { blocked, locked } = describeBuildOption(activeView(game), type);
      if (locked) navigate({ to: 'research', tech: locked });
      else if (blocked) feedback.atControl(button, REFUSALS[blocked]);
      else game.startPlacement(type);
    });
    return {
      type, button,
      show() {
        const option = describeBuildOption(activeView(game), type);
        const isWaiting = option.cost.some(({ short }) => short);
        setText(name, option.name);
        setText(purpose, option.purpose);
        setText(lockText, option.note);
        setHidden(cost, option.locked !== null);
        setHidden(lock, option.locked === null);
        setAttr(button, 'data-state', option.locked ? 'locked' : option.blocked ? 'blocked' : isWaiting ? 'later' : 'ready');
        setAttr(button, 'aria-disabled', String(option.locked !== null || option.blocked !== null));
        setAttr(button, 'aria-label', `${option.name}. ${option.facts.join(' ')}`);
        setTip(button, option.name);
        setTipFacts(button, option.facts, option.locked ? 'Klick: zur Forschung' : option.blocked ? '' : 'Klick: Bauplatz wählen');
        option.cost.forEach(({ amount, short }, index) => {
          const entry = prices[index];
          if (!entry) return;
          setText(entry.amount, String(amount));
          setAttr(entry.price, 'data-short', String(short));
        });
      },
    };
  };
  const groups = BUILD_GROUPS.map(({ title, types, column }) => ({ title, column, cards: types.map(createCard) }));
  const columns = [...new Set(groups.map(({ column }) => column))].map((column) => {
    const stacked = groups.filter((group) => group.column === column);
    return { stacked, cards: stacked.flatMap(({ cards }) => cards) };
  });
  const items = columns.flatMap(({ cards }) => cards);
  const plans = el('div', 'hud-plans');
  plans.append(...columns.map(({ stacked }) => {
    const group = el('section', 'hud-plan-group');
    group.append(...stacked.flatMap(({ title, cards }) => [el('h3', 'hud-tier-title', title), ...cards.map(({ button }) => button)]));
    return group;
  }));
  element.append(header, plans);
  const refresh = (): void => items.forEach((item) => item.show());
  refresh();

  plans.addEventListener('keydown', (event) => {
    const column = columns.findIndex(({ cards }) => cards.some(({ button }) => button === document.activeElement));
    const cards = columns[column]?.cards ?? [];
    const row = cards.findIndex(({ button }) => button === document.activeElement);
    const beside = (step: number): Card | undefined => {
      const next = columns[(column + step + columns.length) % columns.length]?.cards ?? [];
      return next[Math.min(row, next.length - 1)];
    };
    const target = {
      ArrowDown: cards[(row + 1) % cards.length], ArrowUp: cards[(row - 1 + cards.length) % cards.length],
      ArrowRight: beside(1), ArrowLeft: beside(-1),
    }[event.key];
    if (row === -1 || !target) return;
    target.button.focus();
    // Pfeiltasten gehören hier dem Menü, nicht der Kamera.
    event.preventDefault();
    event.stopPropagation();
  });

  const due = createThrottle(0.25);
  const offs = [
    game.on('stateReplaced', refresh), game.on('cityChanged', refresh), game.on('researchChanged', refresh),
  ];
  return {
    element,
    refresh,
    focus(type) {
      const target = (items.find((item) => item.type === type) ?? items[0])?.button;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    },
    update: (dt) => { if (due(dt) && element.offsetParent !== null) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
