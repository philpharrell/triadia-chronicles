import type { GameController } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { createThrottle, el, setAttr, setHidden, setPressed, setText, setTip, type HudPart } from './dom';
import { createLines } from './lines';
import { moodLevel } from './moodContent';

/** Eigene Städte als Reiter, sichtbar ab der zweiten. */
export function createCitySwitcher(game: GameController): HudPart {
  const tabs = createLines<{ id: number; name: string; mood: string }>('div', 'hud-card hud-cities', () => {
    let id = -1;
    const button = el('button', 'hud-city');
    button.type = 'button';
    const dot = el('span', 'hud-city-mood');
    const name = el('span');
    button.append(dot, name);
    button.addEventListener('click', () => game.setCity(id));
    return {
      element: button,
      show(city) {
        ({ id } = city);
        setText(name, city.name);
        setAttr(dot, 'data-mood', city.mood);
        setPressed(button, id === game.city.id);
        setTip(button, `${city.name} zeigen`, 'nextCity');
      },
    };
  });
  tabs.element.setAttribute('role', 'group');
  tabs.element.setAttribute('aria-label', 'Deine Städte');
  const refresh = (): void => {
    const cities = citiesOf(game.state, game.realm.id);
    setHidden(tabs.element, cities.length < 2);
    tabs.show(cities.map(({ id, name, morale }) => ({ id, name, mood: moodLevel(morale.motivation) })));
  };
  refresh();
  const due = createThrottle(0.5);
  const offs = [game.on('cityChanged', refresh), game.on('citiesChanged', refresh), game.on('stateReplaced', refresh)];
  return { element: tabs.element, update: (dt) => { if (due(dt)) refresh(); }, destroy: () => offs.forEach((off) => off()) };
}
