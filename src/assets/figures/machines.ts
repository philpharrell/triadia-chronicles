import type { Ctx } from '../kit/surface';
import { dab, line } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beam, patch, wheel } from './beastKit';
import { fillPlate } from './plate';
import type { BodyPoint, Figure } from './skeleton';
import { halo, spark } from './weapons';

const WOOD = '#a8703f';
const DARK_WOOD = '#7a4a2c';
const GOLD = '#e2b93b';
const LEAF = '#4f9a54';
const BRONZE = '#c98a3c';

/** Rad dreht sich je Schrittzyklus genau eine Speichenlücke weiter, so läuft der Bogen nahtlos. */
const spinOf = (pose: BeastPose): number => (pose.moving ? -(pose.phase / (Math.PI * 2)) * (Math.PI / 3) : 0.2);

/** Katapult auf vier Rädern. Der Wurfarm liegt gespannt hinten und schnellt beim Schuss nach oben. */
export function catapult(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const spin = spinOf(pose);
  const shake = pose.strike * 1.4;
  for (const side of [-1, 1]) {
    for (const f of [-13, 13]) wheel(figure, ctx, [f, side * 11, 7], 7, spin, WOOD, GOLD);
    beam(figure, [-20, side * 7.4, 9.6], [20, side * 7.4, 9.6], 4.4, WOOD);
    // Schräge Stützen des Querbalkens.
    beam(figure, [-6, side * 7.4, 10], [4, side * 7.4, 29 + shake], 3.6, DARK_WOOD, 0.2);
    beam(figure, [15, side * 7.4, 10], [5, side * 7.4, 29 + shake], 3.6, WOOD, 0.3);
    figure.ball([4.6, side * 7.6, 30 + shake], 2.5, GOLD, 0.8);
  }
  for (const f of [-18, -2, 18]) beam(figure, [f, -7.4, 9.6], [f, 7.4, 9.6], 3.8, DARK_WOOD, -0.1);
  beam(figure, [4.6, -8, 29 + shake], [4.6, 8, 29 + shake], 4.2, WOOD, 0.6);
  // Winkel des Arms: gespannt flach nach hinten, beim Schuss fast senkrecht am Querbalken.
  const angle = pose.strike > 0 ? 0.24 + pose.strike * 1.32 : 0.26 - pose.charge * 0.14;
  const at = (d: number, s = 0, lift = 0): BodyPoint => [0.6 - Math.cos(angle) * d, s, 13 + Math.sin(angle) * d + lift];
  beam(figure, at(-3), at(25), 3.8, '#c08a55', 1);
  // Gedrehtes Seilbündel, das den Arm spannt.
  figure.limb([0.6, -6, 13], [0.6, 6, 13], 2.6, 2.6, '#e8d6a8', 0.8, { part: 'seil', mat: 'wood', decal: (f, s) => ((s + f * 0.6 + 40) % 1.5 < 0.36 ? patch('#b89a62', 'cloth') : null) });
  figure.limb(at(24.6), at(27), 4.7, 4.9, DARK_WOOD, 1.2, { part: 'schale', mat: 'wood', decal: (_, s, z) => (Math.abs(z - at(26)[2] - 1.8) < 0.7 ? patch('#7d8698', 'metal') : Math.abs(s) < 0.3 ? patch('#4a2c22', 'wood') : null) });
  figure.mark(at(27, 0, 2.4), (x, y) => dab(ctx, x, y, 4, 2, 0, '#3f2a26'), 2);
  if (pose.strike < 0.4) figure.ball(at(26.6, 0, 5), 4.1, '#9a95a6', 1.6, { part: 'stein', mat: 'leather', decal: (f, s, z) => (Math.abs(Math.sin(f * 0.7 + s * 0.5) + Math.sin(z * 0.8)) < 0.12 ? patch('#6d687c') : null) });
  if (pose.strike < 0.4) figure.mark([-12, 0, 13], () => line(ctx, [figure.screen(at(21)), figure.screen([-18, 0, 10])], '#e8d6a8', 1.3), 1.4);
  pennant(figure, ctx, [4.6, 7.6, 32 + shake], pose.phase * 2 + pose.breath * 1.6);
}

/** Bronzekanone mit Blattranken auf zwei hohen Rädern. Beim Schuss rollt sie zurück. */
export function cannon(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const back = -pose.strike * 5;
  const spin = spinOf(pose) - back * 0.08;
  for (const side of [-1, 1]) {
    wheel(figure, ctx, [back, side * 9.6, 10.4], 10.4, spin, WOOD, GOLD);
    beam(figure, [4 + back, side * 5, 14], [-21 + back, side * 2.6, 3.4], 4, WOOD);
  }
  beam(figure, [back, -9, 10.4], [back, 9, 10.4], 3.4, DARK_WOOD, -0.2);
  figure.limb([-21 + back, -2.6, 3.4], [-21 + back, 2.6, 3.4], 2.6, 2.6, GOLD, 0.4);
  const tilt = 0.2;
  const at = (d: number, up = 0): BodyPoint => [back + Math.cos(tilt) * d, 0, 17.6 + Math.sin(tilt) * d + up];
  // Eingravierte Ranken zwischen den Goldringen.
  const vine = patch('#8a5a22', 'metal');
  const engraved = (f: number, s: number, z: number): ReturnType<typeof patch> | null => {
    const d = (f - back) * Math.cos(tilt) + (z - 17.6) * Math.sin(tilt);
    const turn = Math.atan2(s, (z - 17.6) * Math.cos(tilt) - (f - back) * Math.sin(tilt));
    return Math.abs(turn - 0.7 * Math.sign(turn) - Math.sin(d * 0.8) * 0.16) < 0.05 ? vine : null;
  };
  const metal = { part: 'rohr', mat: 'metal', soft: 0.7 } as const;
  figure.ball(at(-15.4), 2.5, BRONZE, 0.6, { part: 'knauf', mat: 'metal' });
  figure.limb(at(-10), at(0), 7.4, 6.8, BRONZE, 0.8, { ...metal, decal: engraved });
  figure.limb(at(0), at(17), 6.6, 5.2, BRONZE, 0.8, metal);
  for (const [d, r] of [[-6, 7.9], [3, 7.1], [12, 6.1]] as const) figure.limb(at(d - 0.6), at(d + 0.6), r, r, GOLD, 1.1, { part: `ring${d}`, mat: 'metal' });
  figure.limb(at(17), at(20), 6.4, 6.6, BRONZE, 1.4, { part: 'muendung', mat: 'metal' });
  figure.mark(at(21), (x, y) => {
    if (figure.toward(1, 0) < -0.2) return;
    const turn = Math.max(0.36, Math.abs(figure.toward(1, 0)));
    dab(ctx, x, y, 5.2 * turn, 5.2, 0, GOLD);
    dab(ctx, x, y, 3.9 * turn, 4, 0, '#2a1a20');
  }, 3);
  for (const [d, s] of [[-2, 1], [8, 1], [-2, -1], [8, -1]] as const) {
    if (figure.toward(0.1, s) < -0.1) continue;
    const [f, , z] = at(d);
    for (const [o, lift, color] of [[-1.6, 0.4, '#3f8a4a'], [1.8, -0.2, LEAF], [0.2, 1.8, '#74b34e']] as const) figure.tube([[f + o * 0.3, s * 6, z + lift], [f + o * 1.3, s * 7.4, z + lift + 0.8], [f + o * 2.4, s * 7, z + lift + 0.2]], [0.6, 1.5, 0.16], color, 1.4, { part: `blatt${d}${s}${o}`, mat: 'leaf', ink: 0.34 });
  }
  // Zündfunke und Mündungsfeuer.
  if (pose.charge > 0.4) figure.mark(at(-7, 8), (x, y) => spark(ctx, x, y, 3.4), 5);
  if (pose.strike > 0.4) figure.mark(at(27), (x, y) => {
    const s = pose.strike;
    halo(ctx, x, y, 14 * s, '#ffb347');
    spark(ctx, x, y, 7 * s);
  }, 5);
}

/** Wimpel mit Blatt, der im Wind weht. */
function pennant(figure: Figure, ctx: Ctx, foot: BodyPoint, wave: number): void {
  const top: BodyPoint = [foot[0], foot[1], foot[2] + 13.6];
  figure.limb(foot, top, 0.72, 0.6, WOOD, 0.8, { part: 'mast', mat: 'wood', ink: 0.4 });
  figure.ball(top, 1.1, GOLD, 1, { part: 'mastknauf', mat: 'metal', ink: 0.34 });
  figure.mark([foot[0], foot[1], foot[2] + 9], () => {
    const [x, y] = figure.screen(top);
    const bend = Math.sin(wave) * 1.2;
    fillPlate(ctx, [[x + 0.5, y + 0.6], [x + 4.6, y + 1 + bend], [x + 11.6, y + 3.8 - bend], [x + 4.6, y + 6 + bend * 0.6], [x + 0.5, y + 7.6]], LEAF);
    fillPlate(ctx, [[x + 2, y + 4], [x + 3.8, y + 2.8 + bend * 0.7], [x + 6.2, y + 3.8 + bend * 0.4], [x + 3.8, y + 4.9 + bend * 0.7]], GOLD, { round: true, ink: 0.2 });
  }, 2);
}
