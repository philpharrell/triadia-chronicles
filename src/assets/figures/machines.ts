import { css, lit } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beam, wheel } from './beastKit';
import type { BodyPoint, Figure } from './skeleton';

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
    beam(figure, ctx, [-20, side * 7.4, 9.6], [20, side * 7.4, 9.6], 4.4, WOOD);
    // Schräge Stützen des Querbalkens.
    beam(figure, ctx, [-6, side * 7.4, 10], [4, side * 7.4, 29 + shake], 3.6, DARK_WOOD, 0.2);
    beam(figure, ctx, [15, side * 7.4, 10], [5, side * 7.4, 29 + shake], 3.6, WOOD, 0.3);
    figure.ball([4.6, side * 7.6, 30 + shake], 2.5, GOLD, 0.8);
  }
  for (const f of [-18, -2, 18]) beam(figure, ctx, [f, -7.4, 9.6], [f, 7.4, 9.6], 3.8, DARK_WOOD, -0.1);
  beam(figure, ctx, [4.6, -8, 29 + shake], [4.6, 8, 29 + shake], 4.2, WOOD, 0.6);
  // Winkel des Arms: gespannt flach nach hinten, beim Schuss fast senkrecht am Querbalken.
  const angle = pose.strike > 0 ? 0.24 + pose.strike * 1.32 : 0.26 - pose.charge * 0.14;
  const at = (d: number, s = 0, lift = 0): BodyPoint => [0.6 - Math.cos(angle) * d, s, 13 + Math.sin(angle) * d + lift];
  beam(figure, ctx, at(-3), at(25), 3.8, '#c08a55', 1);
  figure.limb([0.6, -6, 13], [0.6, 6, 13], 2.6, 2.6, '#e8d6a8', 0.8);
  figure.ball(at(26), 4.6, DARK_WOOD, 1.2);
  figure.mark(at(27, 0, 2.4), (x, y) => { dab(ctx, x, y, 4.4, 2.4, 0, '#3f2a26'); if (pose.strike < 0.4) { dab(ctx, x, y - 2.8, 4.5, 4.2, 0, '#4d4858'); dab(ctx, x, y - 2.8, 3.9, 3.6, 0, '#9a95a6'); dab(ctx, x - 1.2, y - 4.2, 1.7, 1.2, -0.4, '#d8d4de'); } }, 2);
  if (pose.strike < 0.4) figure.mark([-12, 0, 13], () => line(ctx, [figure.screen(at(21)), figure.screen([-18, 0, 10])], '#e8d6a8', 1.3), 1.4);
  pennant(figure, ctx, [4.6, 7.6, 32 + shake]);
}

/** Bronzekanone mit Blattranken auf zwei hohen Rädern. Beim Schuss rollt sie zurück. */
export function cannon(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const back = -pose.strike * 5;
  const spin = spinOf(pose) - back * 0.08;
  for (const side of [-1, 1]) {
    wheel(figure, ctx, [back, side * 9.6, 10.4], 10.4, spin, WOOD, GOLD);
    beam(figure, ctx, [4 + back, side * 5, 14], [-21 + back, side * 2.6, 3.4], 4, WOOD);
  }
  beam(figure, ctx, [back, -9, 10.4], [back, 9, 10.4], 3.4, DARK_WOOD, -0.2);
  figure.limb([-21 + back, -2.6, 3.4], [-21 + back, 2.6, 3.4], 2.6, 2.6, GOLD, 0.4);
  const tilt = 0.2;
  const at = (d: number, up = 0): BodyPoint => [back + Math.cos(tilt) * d, 0, 17.6 + Math.sin(tilt) * d + up];
  figure.ball(at(-15.4), 2.5, BRONZE, 0.6);
  figure.limb(at(-10), at(0), 7.4, 6.8, BRONZE, 0.8);
  figure.limb(at(0), at(17), 6.6, 5.2, BRONZE, 0.9);
  for (const [d, r] of [[-6, 7.9], [3, 7.1], [12, 6.1]] as const) figure.limb(at(d - 0.6), at(d + 0.6), r, r, GOLD, 1.1);
  figure.limb(at(17), at(20), 6.4, 6.6, BRONZE, 1.4);
  figure.mark(at(21), (x, y) => {
    if (figure.toward(1, 0) < -0.2) return;
    const turn = Math.max(0.36, Math.abs(figure.toward(1, 0)));
    dab(ctx, x, y, 5.2 * turn, 5.2, 0, GOLD);
    dab(ctx, x, y, 3.9 * turn, 4, 0, '#2a1a20');
  }, 3);
  for (const [d, s] of [[-2, 1], [8, 1], [-2, -1], [8, -1]] as const) {
    if (figure.toward(0.1, s) < -0.1) continue;
    figure.mark([at(d)[0], s * 6, at(d)[2]], (x, y) => {
      poly(ctx, [[x - 3.4, y + 0.4], [x, y - 2.4], [x + 3.4, y - 0.4], [x, y + 2]], css(lit(LEAF, 0.4)));
      poly(ctx, [[x - 2.6, y + 0.2], [x, y - 1.8], [x + 2.6, y - 0.4], [x, y + 1]], css(lit(LEAF, 0.86)));
    }, 4);
  }
  // Zündfunke und Mündungsfeuer.
  if (pose.charge > 0.4) figure.mark(at(-7, 8), (x, y) => { dab(ctx, x, y, 2.4, 2.4, 0, '#ff9d2e'); dab(ctx, x, y, 1.4, 1.4, 0, '#fff0a8'); }, 5);
  if (pose.strike > 0.4) figure.mark(at(27), (x, y) => {
    const s = pose.strike;
    dab(ctx, x, y, 6.6 * s, 5.6 * s, 0, '#ffb347');
    dab(ctx, x, y, 3.6 * s, 3 * s, 0, '#fff6c4');
  }, 5);
}

function pennant(figure: Figure, ctx: Ctx, foot: BodyPoint): void {
  figure.mark(foot, (x, y) => {
    line(ctx, [[x, y], [x, y - 13]], '#3d2622', 2.2);
    line(ctx, [[x, y], [x, y - 13]], WOOD, 1.2);
    poly(ctx, [[x + 0.4, y - 13.4], [x + 11.4, y - 10.4], [x + 0.4, y - 6]], '#1e4a2a');
    poly(ctx, [[x + 1, y - 12.4], [x + 9.4, y - 10.2], [x + 1, y - 7]], LEAF);
  }, 4);
}
