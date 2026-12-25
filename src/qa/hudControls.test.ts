import { describe, expect, it } from 'vitest';
import { Fog, Terrain, type PointTarget } from '../core/contracts';
import { Simulation } from '../sim/Simulation';
import { actionFor, ariaShortcut, HOTKEYS, keyCaps, type HudAction, type KeyPress } from '../ui/hotkeys';
import { describeCommand, describeHover } from '../ui/hoverContent';
import { placeAbove, placeAtControl, placeAtPointer } from '../ui/placement';
import { groupCentre, neighbourCitizen, nextNation, selectionPlace } from '../ui/selectionTools';
import { STEP } from './helpers';

const press = (key: string, held: Partial<KeyPress> = {}): KeyPress => ({
  key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...held,
});

describe('Tastenbelegung', () => {
  it('ordnet jeder Taste der Liste genau ihre Aktion zu', () => {
    for (const action of Object.keys(HOTKEYS) as HudAction[]) {
      const { key, shift = false, command = false } = HOTKEYS[action];
      expect(actionFor(press(key, { shiftKey: shift, metaKey: command }))).toBe(action);
      expect(keyCaps(action, true).length).toBeGreaterThan(0);
      expect(ariaShortcut(action)).not.toBe('');
    }
  });

  it('lässt Browserkürzel und die Kameratasten in Ruhe', () => {
    for (const key of ['c', 'f', 'h', 'b', 'v', '1', '2', '3', ' ', 'Tab']) {
      expect(actionFor(press(key, { metaKey: true })), `Cmd+${key}`).toBeNull();
      expect(actionFor(press(key, { ctrlKey: true })), `Strg+${key}`).toBeNull();
      expect(actionFor(press(key, { altKey: true })), `Alt+${key}`).toBeNull();
    }
    for (const key of ['w', 'a', 's', 'd', '+', '-', 'ArrowUp', 'ArrowLeft']) expect(actionFor(press(key))).toBeNull();
    expect(actionFor(press('a', { metaKey: true, ctrlKey: true }))).toBeNull();
    expect(actionFor(press('a', { metaKey: true, shiftKey: true }))).toBeNull();
  });

  it('kennt Feststelltaste, Strg+A und das Fragezeichen mit Umschalt', () => {
    expect(actionFor(press('H'))).toBe('village');
    expect(actionFor(press('a', { ctrlKey: true }))).toBe('allCitizens');
    expect(actionFor(press('?', { shiftKey: true }))).toBe('help');
    expect(keyCaps('allCitizens', true)).toEqual(['⌘', 'A']);
    expect(keyCaps('allCitizens', false)).toEqual(['Strg', 'A']);
  });
});

describe('Platzierung schwebender Elemente', () => {
  const view = { width: 1440, height: 760 };
  const size = { width: 200, height: 80 };

  it('hält jeden Tooltip im Bild und den Zeiger frei', () => {
    for (let x = 0; x <= view.width; x += 45) {
      for (let y = 0; y <= view.height; y += 38) {
        const spot = placeAtPointer({ x, y }, size, view, 18);
        expect(spot.x).toBeGreaterThanOrEqual(8);
        expect(spot.y).toBeGreaterThanOrEqual(8);
        expect(spot.x + size.width).toBeLessThanOrEqual(view.width - 8);
        expect(spot.y + size.height).toBeLessThanOrEqual(view.height - 8);
        const covers = x > spot.x && x < spot.x + size.width && y > spot.y && y < spot.y + size.height;
        expect(covers, `${x}|${y}`).toBe(false);
      }
    }
  });

  it('weicht Knöpfen nach unten oder oben aus', () => {
    const top = { left: 600, top: 12, right: 640, bottom: 52 };
    const bottom = { left: 1390, top: 700, right: 1430, bottom: 740 };
    expect(placeAtControl(top, size, view, 8)).toEqual({ x: 520, y: 60 });
    expect(placeAtControl(bottom, size, view, 8)).toEqual({ x: 1232, y: 612 });
  });

  it('setzt Antworten über den Knopf und nur ohne Platz darunter', () => {
    expect(placeAbove({ left: 600, top: 400, right: 640, bottom: 440 }, size, view, 8)).toEqual({ x: 520, y: 312 });
    expect(placeAbove({ left: 600, top: 12, right: 640, bottom: 52 }, size, view, 8)).toEqual({ x: 520, y: 60 });
  });
});

describe('Hinweise unter dem Zeiger', () => {
  const sim = new Simulation(12, 'azurier');
  const { state } = sim;
  for (let i = 0; i < 20; i += 1) sim.step(STEP);
  const [first, second] = state.citizens;
  if (!first || !second) throw new Error('Das Dorf ist leer.');
  const chosen = { kind: 'citizens', ids: [first.id, second.id] } as const;
  const tileAt = (index: number): PointTarget =>
    ({ kind: 'tile', x: index % state.map.width, y: Math.floor(index / state.map.width) });

  it('sagt über jeder unerforschten Kachel dasselbe', () => {
    const texts = new Set<string>();
    state.fog.values.forEach((fog, index) => {
      if (fog === Fog.Hidden) texts.add(JSON.stringify(describeHover(state, chosen, tileAt(index))));
    });
    for (const node of state.map.nodes.values()) {
      if (state.fog.values[Math.floor(node.y) * state.map.width + Math.floor(node.x)] !== Fog.Hidden) continue;
      texts.add(JSON.stringify(describeHover(state, chosen, { kind: 'node', id: node.id })));
    }
    expect([...texts]).toEqual([
      JSON.stringify({ title: 'Unerforschtes Gebiet', facts: [], action: 'Rechtsklick: hierher gehen' }),
    ]);
  });

  it('nennt die Wirkung des Rechtsklicks nur mit ausgewählten Bürgern', () => {
    const [building] = state.settlement.buildings;
    if (!building) throw new Error('Das Dorf ist leer.');
    const target: PointTarget = { kind: 'building', id: building.id };
    expect(describeHover(state, null, target)?.action).toBeNull();
    expect(describeHover(state, target, target)?.action).toBeNull();
    expect(describeHover(state, chosen, target)?.action).toBe('Rechtsklick: zum Eingang gehen');
    const self: PointTarget = { kind: 'citizen', id: first.id };
    expect(describeHover(state, self, self)?.action).toBeNull();
    expect(describeHover(state, null, { kind: 'node', id: -1 })).toBeNull();
  });

  it('verspricht auf offenem Wasser nichts, was kein Befehl einlöst', () => {
    state.fog.enabled = false;
    let checked = 0;
    for (let index = 0; index < state.map.terrain.length; index += 7) {
      const target = tileAt(index);
      if (state.map.terrain[index] !== Terrain.Water || describeCommand(state, target, [first.profession]) !== null) continue;
      expect(new Simulation(12, 'azurier').economy.command([first.id], target)).toBe(0);
      checked += 1;
    }
    state.fog.enabled = true;
    expect(checked).toBeGreaterThan(0);
  });
});

describe('Auswahlhilfen', () => {
  const { state } = new Simulation(12, 'azurier');

  it('findet die Mitte einer Gruppe über die Kartennaht hinweg', () => {
    const [a, b] = state.citizens;
    if (!a || !b) throw new Error('Das Dorf ist leer.');
    const before = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }] as const;
    Object.assign(a, { x: state.map.width - 1, y: 5 });
    Object.assign(b, { x: 3, y: 7 });
    const centre = groupCentre(state, [a.id, b.id]);
    expect(centre?.x).toBeCloseTo(1);
    expect(centre?.y).toBeCloseTo(6);
    expect(selectionPlace(state, { kind: 'citizens', ids: [a.id, b.id] })).toEqual(centre);
    expect(groupCentre(state, [-1])).toBeNull();
    Object.assign(a, before[0]);
    Object.assign(b, before[1]);
  });

  it('läuft mit Tab einmal durch alle Bürger und zurück', () => {
    const seen: number[] = [];
    let id = neighbourCitizen(state, null, 1);
    for (let i = 0; i < state.citizens.length && id !== null; i += 1) {
      seen.push(id);
      id = neighbourCitizen(state, { kind: 'citizen', id }, 1);
    }
    expect(new Set(seen).size).toBe(state.citizens.length);
    expect(id).toBe(seen[0]);
    expect(neighbourCitizen(state, { kind: 'citizen', id: seen[0] ?? -1 }, -1)).toBe(seen[seen.length - 1]);
    expect(nextNation(nextNation(nextNation('azurier')))).toBe('azurier');
  });
});
