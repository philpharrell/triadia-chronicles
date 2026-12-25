import type { GameController } from '../core/contracts';
import { createBar, createThrottle, el, setAttr, setHidden, setText, setTip, setTipFacts, type HudPart } from './dom';
import { describeResources, LEVEL_WORDS, type ResourceEntry, type ResourceId } from './economyContent';
import { icon } from './icons';

/** Vorräte, freie Träger und Gold. Jeder Eintrag erklärt sich im Tooltip und öffnet das passende Gebäude. */
export function createResourceBar(game: GameController): HudPart {
  const element = el('section', 'hud-card hud-resources');
  element.setAttribute('aria-label', 'Vorräte und Gold');

  /** Lernen kann man in der Schule, alles andere verwaltet das Rathaus. */
  const open = (id: ResourceId): void => {
    const { buildings } = game.state.settlement;
    const school = id === 'carriers' ? buildings.find(({ type, status }) => type === 'school' && status !== 'site') : undefined;
    const building = school ?? buildings.find(({ type }) => type === 'townHall');
    if (building) game.select({ kind: 'building', id: building.id });
  };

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
    button.addEventListener('click', () => open(id));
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
      setTipFacts(button, entry.facts, id === 'carriers' ? 'Klick: Schule öffnen' : 'Klick: Rathaus öffnen');
      setAttr(button, 'aria-label', `${entry.label}: ${entry.value}. ${entry.facts.join(' ')}`);
    };
  };

  const items = describeResources(game.state).map(createItem);
  const refresh = (): void => describeResources(game.state).forEach((entry, index) => items[index]?.(entry));
  refresh();
  const due = createThrottle(0.2);
  const offs = [game.on('nationChanged', refresh), game.on('stateReplaced', refresh)];
  return {
    element,
    update: (dt) => { if (due(dt)) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
