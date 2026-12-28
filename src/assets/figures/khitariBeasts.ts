import { css, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beastEyes, shellMarks, sixLegs } from './beastKit';
import type { BodyPoint, Figure } from './skeleton';

const DARK = '#4a2418';
const HORN = '#ffe3a6';

const bounce = (pose: BeastPose, height: number): number => pose.breath * 0.6 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * height : 0);

/** Zangen oder Klauen: zwei gebogene Glieder je Seite. `open` spreizt sie. */
function pincers(figure: Figure, root: BodyPoint, length: number, spread: number, open: number, r: number, color: string): void {
  for (const side of [-1, 1]) {
    const elbow: BodyPoint = [root[0] + length * 0.5, side * (root[1] + spread + open), root[2]];
    const tip: BodyPoint = [root[0] + length, side * (root[1] * 0.4 + open * 0.8), root[2] - 0.6];
    figure.limb([root[0], side * root[1], root[2]], elbow, r, r * 0.86, color, 0.8);
    figure.limb(elbow, tip, r * 0.86, r * 0.24, color, 1);
  }
}

/** Saboteur-Käfer: flach, dunkel und schnell, mit Glutkrügen auf dem Rücken. */
export function saboteurBeetle(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const lunge = pose.strike * 5 - pose.charge * 2.6;
  const z = 7.6 + bounce(pose, 0.8);
  sixLegs(figure, pose, [[8, 3.4], [-0.4, 0.4], [-8.4, -3.4]], 5.4, 12.4, 1.4, '#a5662c', DARK);
  figure.limb([-11 + lunge, 0, z - 0.6], [5 + lunge, 0, z], 6.4, 7.8, '#5a3a5c', 0.2);
  shellMarks(figure, ctx, (f) => [z, 7.2 + f * 0.05], 8 + lunge, -16 + lunge, [[2 + lunge, 0.9, 1.9], [-4 + lunge, 0.9, 2], [-10 + lunge, 0.8, 1.7]], '#f2b544');
  figure.limb([10 + lunge, 0, z - 0.8], [13.4 + lunge, 0, z - 1.8], 5, 3.8, '#7a4a2c', 0.5);
  beastEyes(figure, ctx, [14 + lunge, 3.1, z + 0.2], 1.6, '#5a1f1a', '#ffd36b');
  pincers(figure, [15 + lunge, 2.8, z - 2.4], 9.6, 1.6, pose.charge * 2.8 - pose.strike * 1.2, 1.6, HORN);
  for (const side of [-1, 1]) figure.limb([13 + lunge, side * 1.8, z + 2.4], [17.4 + lunge, side * 6, z + 8], 0.66, 0.4, DARK, 1);
  // Zwei Glutkrüge unter einem Gurt.
  figure.limb([-5 + lunge, -6.4, z + 2], [-5 + lunge, 6.4, z + 2], 1.2, 1.2, '#4a2f26', 1);
  for (const side of [-1, 1]) {
    figure.ball([-5 + lunge, side * 3.6, z + 8.8], 3.4, '#9a5230', 5);
    figure.mark([-5 + lunge, side * 3.6, z + 11.6], (x, y) => {
      dab(ctx, x, y, 2.6, 1.4, 0, '#3a1c18');
      dab(ctx, x, y, 2, 1, 0, '#ff8a2a');
      dab(ctx, x, y - 1.6 - pose.breath * 0.6, 1, 1.6, 0, '#ffd75e');
    }, 7);
  }
}

/** Spuck-Kreatur: aufgerichtete Raupe mit prallem Saftbeutel, der vor dem Schuss anschwillt. */
export function spitter(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const wave = (i: number): number => (pose.moving ? Math.sin(pose.phase + i * 1.1) * 1.6 : pose.breath * 0.3 * i * 0.4);
  const recoil = pose.strike * 3 - pose.charge * 3.4;
  const body: readonly (readonly [number, number, number])[] = [[-20, 5, 4.6], [-13, 6.6, 6], [-5, 8, 7.2], [3, 11, 7.6], [7 + recoil * 0.4, 20, 6.8], [9 + recoil * 0.8, 29, 6]];
  body.forEach(([f, z, r], i) => {
    figure.ball([f, 0, z + wave(i)], r, i % 2 ? '#d89a3a' : '#a8672c');
    figure.limb([f - 1, 0, z + r + wave(i) - 0.6], [f - 3.4, 0, z + r + 3.8 + wave(i)], 1.7, 0.3, '#6b3a1c', 1);
    if (i < 4) for (const side of [-1, 1]) figure.limb([f, side * r * 0.7, z - 2], [f + 0.6 + wave(i + side) * 0.7, side * (r + 1.6), 1], 1.7, 1.2, DARK, 0.1);
  });
  // Der Beutel leuchtet grün durch die Haut.
  const swell = 6.4 + pose.charge * 3 - pose.strike * 1.4;
  figure.ball([12 + recoil * 0.4, 0, 18.4], swell, mix('#b8cf3e', '#f0ff8a', pose.charge * 0.7), 1);
  figure.mark([12 + recoil * 0.4, 0, 18.4], (x, y) => {
    if (figure.toward(1, 0) < -0.4) return;
    dab(ctx, x - swell * 0.34, y - swell * 0.4, swell * 0.3, swell * 0.2, -0.5, 'rgba(255,255,230,0.85)');
    for (const [dx, dy, r] of [[0.3, 0.3, 0.2], [-0.2, 0.46, 0.14], [0.46, -0.16, 0.12]] as const) dab(ctx, x + dx * swell, y + dy * swell, r * swell, r * swell, 0, 'rgba(120,150,30,0.6)');
  }, 2.6);
  const head: BodyPoint = [12 + recoil, 0, 35.4];
  figure.ball(head, 6.2, '#d89a3a', 0.8);
  // Rüsselförmiges Maul, schräg nach oben gerichtet.
  const mouth: BodyPoint = [head[0] + 11, 0, head[2] + 4 + pose.charge * 2];
  figure.limb([head[0] + 3.6, 0, head[2]], mouth, 3.8, 3, '#a8672c', 1.4);
  figure.mark(mouth, (x, y) => {
    if (figure.toward(1, 0) > -0.5) { dab(ctx, x, y - 0.4, 2.8, 2.4, 0, DARK); dab(ctx, x, y - 0.2, 1.8, 1.5, 0, '#c8e04a'); }
    if (pose.strike > 0.4) { dab(ctx, x, y - 1, 4.2 * pose.strike, 3.6 * pose.strike, 0, '#b8d83e'); dab(ctx, x, y - 1, 3 * pose.strike, 2.6 * pose.strike, 0, '#eaff9a'); }
  }, 2.4);
  beastEyes(figure, ctx, [head[0] + 2.4, 4.4, head[2] + 2.4], 2, '#3a1c18', '#fff0a8');
  for (const side of [-1, 1]) {
    figure.limb([head[0] - 1, side * 2.8, head[2] + 4.8], [head[0] - 3.6, side * 6, head[2] + 10.4], 0.9, 0.5, '#6b3a1c', 1.6);
    figure.ball([head[0] - 3.6, side * 6, head[2] + 10.8], 1.4, '#c8e04a', 1.7);
  }
}

/** Brutwächter: aufrechter, mächtiger Panzerkäfer mit Horn und Klauen, auf dem Rücken trägt er leuchtende Waben. */
export function broodGuard(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const step = pose.moving ? Math.sin(pose.phase) : 0;
  const lean = pose.strike * 6 - pose.charge * 2.8;
  const up = bounce(pose, 1.2) - pose.strike * 2;
  const amber = '#d18a30';
  const shell = '#8a4526';
  for (const side of [-1, 1]) {
    const lift = pose.moving ? Math.max(0, Math.cos(pose.phase) * side) * 3 : 0;
    const foot: BodyPoint = [step * side * 6 + 1, side * 8, 2.6 + lift];
    const knee: BodyPoint = [step * side * 3 + 3.6, side * 9, 10 + lift * 0.6];
    figure.limb([0, side * 6, 17 + up], knee, 5, 4, amber);
    figure.limb(knee, foot, 4, 3.4, shell);
    figure.limb([foot[0], foot[1], foot[2]], [foot[0] + 4.6, foot[1], foot[2] - 0.4], 3, 2.2, DARK, 0.2);
  }
  // Bauch mit hellen Platten, darüber die breite Brust.
  figure.limb([0, 0, 18 + up], [lean * 0.4, 0, 28 + up], 9.4, 10, amber);
  for (let i = 0; i < 3; i += 1) figure.limb([8 + lean * 0.2 + i * 0.5, -4.4, 16.6 + i * 4.6 + up], [8 + lean * 0.2 + i * 0.5, 4.4, 16.6 + i * 4.6 + up], 2.1, 2.1, '#f0c87a', 1.2);
  figure.limb([lean * 0.6, -6.4, 35 + up], [lean * 0.6, 6.4, 35 + up], 8.6, 8.6, shell, 0.4);
  // Rückenpanzer mit Waben voller Brut.
  figure.limb([-8 + lean * 0.3, 0, 22 + up], [-7 + lean * 0.6, 0, 38 + up], 10.4, 9.6, shell, -0.6);
  for (const [s, z] of [[-4.4, 26], [4.4, 26], [0, 33], [-5, 39.4], [5, 39.4]] as const) {
    if (figure.toward(-1, s * 0.06) < 0.1) continue;
    figure.mark([-17 + lean * 0.5 + Math.abs(s) * 0.4, s, z + up], (x, y) => {
      const hex = (r: number, color: string): void => { ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i < 6; i += 1) ctx.lineTo(x + Math.cos((i / 3) * Math.PI) * r, y + Math.sin((i / 3) * Math.PI) * r); ctx.fill(); };
      hex(4, DARK);
      hex(3.2, '#ffb52e');
      dab(ctx, x - 0.4, y + 0.2, 1.7, 1.4, 0.3, '#fff3cf');
    }, 9);
  }
  arms(figure, pose, lean, up, amber, shell);
  // Kopf tief zwischen den Schultern, mit großem Stirnhorn.
  const head: BodyPoint = [9 + lean, 0, 42 + up - pose.strike * 2];
  figure.limb([head[0] - 3, 0, head[2] + 0.6], [head[0] + 1, 0, head[2] - 1], 6.4, 5.4, amber, 1);
  figure.limb([head[0] - 3, 0, head[2] + 4], [head[0] - 0.6, 0, head[2] + 4.4], 5.4, 4.4, shell, 1.4);
  figure.limb([head[0] + 2.6, 0, head[2] + 5.4], [head[0] + 8, 0, head[2] + 11], 2.6, 1.8, HORN, 2);
  figure.limb([head[0] + 8, 0, head[2] + 11], [head[0] + 9, 0, head[2] + 15], 1.8, 0.4, HORN, 2);
  beastEyes(figure, ctx, [head[0] + 4.4, 3.4, head[2] + 0.2], 1.8, '#5a1f1a', '#ffe690');
  pincers(figure, [head[0] + 4.4, 2, head[2] - 4], 5, 0.8, pose.charge, 1, HORN);
  if (figure.toward(1, 0) < -0.3) figure.mark([-10 + lean * 0.5, 0, 46 + up], (x, y) => line(ctx, [[x, y], [x, y + 24]], css(lit(shell, 0.16)), 1.2), 8);
}

/** Zwei schwere Arme: Der rechte holt aus und schlägt, der linke schützt. */
function arms(figure: Figure, pose: BeastPose, lean: number, up: number, amber: string, shell: string): void {
  for (const side of [-1, 1]) {
    const swing = pose.moving ? Math.sin(pose.phase) * -side * 4 : 0;
    const active = side > 0 ? 1 : 0.35;
    const raise = pose.charge * 20 * active + pose.strike * 6 * active;
    const shoulder: BodyPoint = [lean * 0.6, side * 13, 36 + up];
    const hand: BodyPoint = [6 + lean + swing + pose.strike * 9 * active - pose.charge * 4 * active, side * (17 - pose.strike * 6 * active), 18 + up + raise];
    const elbow: BodyPoint = [(shoulder[0] + hand[0]) / 2 - 1.4, side * 19, (shoulder[2] + hand[2]) / 2 + 1];
    figure.ball(shoulder, 6, shell, 1);
    figure.limb([shoulder[0], side * 15, shoulder[2] + 4], [shoulder[0] - 1, side * 19.6, shoulder[2] + 9], 1.9, 0.4, HORN, 1.6);
    figure.limb(shoulder, elbow, 4.2, 3.6, amber, 0.4);
    figure.limb(elbow, hand, 4, 4.8, shell, 0.8);
    for (const o of [-2.6, 0, 2.6]) figure.limb([hand[0] + 1.6, hand[1] + o, hand[2] - 1.6], [hand[0] + 7.4, hand[1] + o * 0.8 - side * 0.6, hand[2] - 5], 1.6, 0.35, HORN, 1.6);
  }
}
