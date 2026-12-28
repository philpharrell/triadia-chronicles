import type { GameController } from '../core/contracts';
import { activeView } from './cityView';
import { createThrottle, el, setAttr, setText, setTip, setTipFacts, type HudPart } from './dom';
import { formatClock } from './format';
import { describeMood, moodLevel } from './moodContent';

/** Name der Stadt, Bürger gegen Wohnraum, Stimmung und Spielzeit. Ein Klick öffnet die Übersicht. */
export function createVillageCard(game: GameController, onOpen: () => void): HudPart {
  const element = el('button', 'hud-card hud-village');
  element.type = 'button';
  element.setAttribute('aria-controls', 'hud-panel-overview');
  element.addEventListener('click', onOpen);
  const name = el('span', 'hud-title');
  const facts = el('span', 'hud-facts');
  const fact = (label: string): HTMLElement => {
    const group = el('span');
    const value = el('b');
    group.append(el('small', '', label), value);
    facts.append(group);
    return value;
  };
  const citizens = fact('Bürger');
  const mood = fact('Stimmung');
  const time = fact('Spielzeit');
  element.append(name, facts);
  setTip(element, 'Stadtübersicht', 'overview');

  const due = createThrottle(0.25);
  const refresh = (): void => {
    const view = activeView(game);
    const { city, citizens: people, state: { clock } } = view;
    const { effect, word } = describeMood(view);
    const count = `${people.length}/${city.population.limit}`;
    setText(name, city.name);
    setText(citizens, count);
    setText(mood, `${Math.round(city.morale.motivation)} %`);
    setAttr(mood, 'data-mood', moodLevel(city.morale.motivation));
    setText(time, formatClock(clock.seconds));
    setTipFacts(element, [`Die Stimmung ist ${word}. ${effect}`], 'Klick: Was braucht deine Stadt?');
    setAttr(element, 'aria-label', `Übersicht von ${city.name}, ${count} Bürger, Stimmung ${word}`);
  };
  refresh();
  const off = game.on('cityChanged', refresh);
  return { element, update: (dt) => { if (due(dt)) refresh(); }, destroy: off };
}
