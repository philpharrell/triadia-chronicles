import type { GameController } from '../core/contracts';
import { activeView } from './cityView';
import { createBar, createThrottle, el, setAttr, setHidden, setText, setTip, setTipFacts, type HudPart } from './dom';
import { describeResources, LEVEL_WORDS, playsRole, type ResourceEntry, type ResourceId } from './economyContent';
import { icon } from './icons';

export interface ResourceBar extends HudPart {
  /** Markiert den Eintrag, dessen Karte offen ist. */
  mark(open: ResourceId | null): void;
  /** Öffnet die Karte zu einem Vorrat wie ein Klick auf den Eintrag. */
  open(id: ResourceId): void;
}

/** Ab hier sind die Zahlen dreistellig, dann entfällt die Kapazität neben „voll“. */
const LARGE_CAPACITY = 100;

/** Vorräte, freie Träger und Gold. Ein Klick öffnet die Karte, die den Eintrag erklärt. */
export function createResourceBar(game: GameController, onPick: (id: ResourceId, entry: HTMLElement) => void): ResourceBar {
  const element = el('section', 'hud-card hud-resources');
  element.setAttribute('aria-label', 'Vorräte und Gold');

  const buttons = new Map<ResourceId, HTMLButtonElement>();

  const createItem = ({ id }: ResourceEntry): ((entry: ResourceEntry) => void) => {
    const button = el('button', 'hud-res');
    button.type = 'button';
    button.dataset.id = id;
    const symbol = el('span', 'hud-res-icon');
    const label = el('span', 'hud-res-label');
    const word = el('span', 'hud-res-word');
    const caption = el('span', 'hud-res-caption');
    caption.append(label);
    const value = el('b');
    const extra = el('small');
    const amount = el('span', 'hud-res-amount');
    amount.append(value, extra, word);
    const bar = createBar();
    button.append(symbol, caption, amount, bar.element);
    button.setAttribute('aria-controls', 'hud-panel-resource');
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => onPick(id, button));
    buttons.set(id, button);
    element.append(button);
    let shownIcon = '';
    return (entry) => {
      if (shownIcon !== entry.icon) {
        shownIcon = entry.icon;
        symbol.replaceChildren(icon(entry.icon));
      }
      setAttr(button, 'data-level', entry.level);
      setText(label, entry.label);
      setText(word, id === 'carriers' ? '' : LEVEL_WORDS[entry.level]);
      setText(value, entry.value);
      setText(extra, entry.extra);
      setHidden(bar.element, entry.fill === null);
      bar.set(entry.fill ?? 0);
      setTip(button, `${entry.label}: ${entry.value}`);
      setTipFacts(button, entry.facts, 'Klick: Woher und wofür?');
      setAttr(button, 'aria-label', `${entry.label}: ${entry.value}. ${entry.facts.join(' ')}`);
    };
  };

  const items = describeResources(activeView(game)).map(createItem);
  const refresh = (): void => {
    element.classList.toggle('is-large', game.city.storage.capacityPerGood >= LARGE_CAPACITY);
    const view = activeView(game);
    for (const [id, button] of buttons) setHidden(button, !playsRole(view, id));
    element.dataset.count = String([...buttons.keys()].filter((id) => playsRole(view, id)).length);
    describeResources(view).forEach((entry, index) => items[index]?.(entry));
  };
  refresh();
  const due = createThrottle(0.2);
  const offs = [game.on('stateReplaced', refresh), game.on('cityChanged', refresh)];
  return {
    element,
    open(id) {
      const button = buttons.get(id);
      if (button) onPick(id, button);
    },
    mark(open) {
      for (const [id, button] of buttons) setAttr(button, 'aria-expanded', String(id === open));
    },
    update: (dt) => { if (due(dt)) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
