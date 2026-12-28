import type { SettlementState, SimState, TilePos } from '../../core/contracts';
import { playerRealm } from '../../core/realm';
import { torusDistance } from '../../core/torus';
import { rgb } from '../../assets/kit/color';
import { NATIONS } from '../../data/nations';
import { MAX_CIRCLES } from './groundShader';

/** Deutlichkeit der Grenze eigener, nicht gewählter Städte und fremder Reiche. */
const QUIET = 0.5;
const FOREIGN = 0.72;

/** Ein Kreis eines Stadtgebiets in der Form, die der Bodenshader liest. */
export interface BorderCircle { x: number; y: number; radius: number; strength: number; color: readonly [number, number, number]; rank: number }

/** Vorrang eines Kreises: 1 für die beim Bauen gemeinte Stadt, 0 für eigene, -1 für fremde, die im Verborgenen nie erscheinen. */
const rankOf = (city: SettlementState, home: number, focused: number): number => (city.realmId !== home ? -1 : city.id === focused ? 1 : 0);

/** Kreise aller Städte samt Außenposten. Sind es zu viele, gewinnen die nächsten zur Bildmitte. */
export function borderCircles(state: SimState, middle: TilePos, focused: number, active: number): BorderCircle[] {
  const home = playerRealm(state).id;
  const circles = state.cities.filter(({ territory }) => territory > 0).flatMap((city) => {
    const [r, g, b] = rgb(NATIONS[city.nation].colors.primary);
    const look = { strength: city.id === active ? 1 : city.realmId === home ? QUIET : FOREIGN, color: [r / 255, g / 255, b / 255] as const, rank: rankOf(city, home, focused) };
    return [{ ...city.center, radius: city.territory }, ...city.outposts].map(({ x, y, radius }): BorderCircle => ({ x, y, radius, ...look }));
  });
  if (circles.length <= MAX_CIRCLES) return circles;
  const far = (circle: BorderCircle): number => torusDistance(state.map, circle, middle) - circle.radius;
  return circles.sort((a, b) => far(a) - far(b)).slice(0, MAX_CIRCLES);
}
