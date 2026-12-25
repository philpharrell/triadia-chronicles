import type { GameController } from '../core/contracts';
import { createThrottle, el, setText, type HudPart } from './dom';
import { formatClock } from './format';

/** Zeigt nur Tatsachen, die es in dieser Phase wirklich gibt. */
export function createVillageCard(game: GameController): HudPart {
  const element = el('section', 'hud-card hud-village');
  element.setAttribute('aria-label', 'Dorfübersicht');
  const name = el('h1', 'hud-title');
  const facts = el('dl', 'hud-facts');
  const fact = (long: string): HTMLElement => {
    const group = el('div');
    const value = el('dd');
    group.append(el('dt', '', long), value);
    facts.append(group);
    return value;
  };
  const citizens = fact('Bürger');
  const buildings = fact('Gebäude');
  const time = fact('Spielzeit');
  element.append(name, facts);

  const due = createThrottle(0.25);
  const refresh = (): void => {
    const { settlement, citizens: people, clock } = game.state;
    setText(name, settlement.name);
    setText(citizens, String(people.length));
    setText(buildings, String(settlement.buildings.length));
    setText(time, formatClock(clock.seconds));
  };
  refresh();
  return { element, update: (dt) => { if (due(dt)) refresh(); }, destroy: () => undefined };
}
