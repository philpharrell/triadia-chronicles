import { expect } from 'vitest';
import { Fog, Terrain, type MovingEntity } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import { indexOf, STEP } from './helpers';

const GAME_MINUTES = 6;
/** In jedem Fenster muss jeder Bürger vorankommen, sonst hängt er fest. */
const WINDOW_SECONDS = 60;
const MIN_WALK_PER_WINDOW = 2;

function problemOf(sim: Simulation, entity: MovingEntity): string | null {
  const { map } = sim.state;
  const { x, y, prevX, prevY, dirX, dirY } = entity;
  if (![x, y, prevX, prevY, dirX, dirY].every(Number.isFinite)) return 'keine Zahl';
  if (x < 0 || x >= map.width || y < 0 || y >= map.height) return 'außerhalb der Karte';
  if (map.terrain[indexOf(map, x, y)] === Terrain.Water) return 'im Wasser';
  if (torusDistance(map, { x: prevX, y: prevY }, { x, y }) > 1) return 'gesprungen';
  return null;
}

/** Lässt eine Welt mehrere Spielminuten laufen und prüft jeden Schritt. */
export function runWorld(seed: number): void {
  const sim = new Simulation(seed, 'azurier');
  const { state } = sim;
  expect(state.citizens.length).toBeGreaterThan(0);
  expect(state.animals.length).toBeGreaterThan(0);
  const exploredAtStart = state.fog.values.filter((v) => v !== Fog.Hidden).length;
  const walked = new Map<number, number>();
  const windowTicks = Math.round(WINDOW_SECONDS / STEP);

  for (let tick = 1; tick <= GAME_MINUTES * windowTicks * (60 / WINDOW_SECONDS); tick += 1) {
    sim.step(STEP);
    for (const entity of [...state.citizens, ...state.animals]) {
      const problem = problemOf(sim, entity);
      if (problem) throw new Error(`Seed ${seed}, Schritt ${tick}, Id ${entity.id}: ${problem} (${entity.x}, ${entity.y})`);
    }
    for (const c of state.citizens) {
      const step = torusDistance(state.map, { x: c.prevX, y: c.prevY }, c);
      walked.set(c.id, (walked.get(c.id) ?? 0) + step);
    }
    if (tick % windowTicks !== 0) continue;
    for (const c of state.citizens) {
      expect(walked.get(c.id) ?? 0, `${c.name} hängt fest (Seed ${seed}, Schritt ${tick})`)
        .toBeGreaterThan(MIN_WALK_PER_WINDOW);
    }
    walked.clear();
  }

  const { map, wear, fog, clock } = state;
  expect(clock.seconds).toBeCloseTo(GAME_MINUTES * 60, 3);
  expect(wear.values.every((v) => v >= 0 && v <= 1)).toBe(true);
  let trails = 0;
  wear.values.forEach((value, i) => {
    if (value > 0) expect(map.terrain[i]).not.toBe(Terrain.Water);
    if (wear.speedFactor(i % map.width, Math.floor(i / map.width)) > 1.05) trails += 1;
  });
  expect(trails, 'spürbare Trampelpfade').toBeGreaterThan(0);
  expect(fog.values.filter((v) => v !== Fog.Hidden).length).toBeGreaterThanOrEqual(exploredAtStart);
}
