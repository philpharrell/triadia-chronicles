import { css, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beastEyes, shellMarks, sixLegs } from './beastKit';
import type { BodyPoint, Figure } from './skeleton';

const DARK = '#3a2430';
const BRASS = '#e2b04a';

/** Sprengkäfer: kugelrunder roter Panzer, Eisenband und eine Lunte, die beim Angriff sprüht. */
export function blastBeetle(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const lunge = pose.strike * 5 - pose.charge * 2.4;
  const z = 14 + pose.breath * 0.7 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * 0.9 : 0) + pose.charge * 1.6;
  sixLegs(figure, pose, [[8.4, 2.6], [0.6, 0.6], [-7.6, -2.6]], 8, 13, 1.7, '#8a5a44', DARK);
  // Unter dem Panzer glimmt es, je näher der Schlag kommt.
  const heat = css(mix('#b5613a', '#ffd75e', Math.max(pose.charge, pose.strike)));
  figure.limb([-7.6 + lunge, 0, z - 5], [6 + lunge, 0, z - 5], 8.6, 7.6, mix('#b5613a', '#ffd75e', Math.max(pose.charge, pose.strike) * 0.9), -0.3);
  figure.limb([-5.4 + lunge, 0, z + 1], [2.8 + lunge, 0, z + 1], 11.8, 11, '#d8503c', 0.3);
  shellMarks(figure, ctx, () => [z + 1, 11.8], 11 + lunge, -14 + lunge, [[4 + lunge, 0.8, 2.2], [-4.4 + lunge, 0.55, 2.5], [-3 + lunge, 1.25, 2.4], [-11 + lunge, 0.9, 2]], 'rgba(58,20,34,0.82)');
  // Eisenband mit Lunte.
  const top: BodyPoint = [-1.4 + lunge, 0, z + 12.6];
  figure.mark(top, (x, y) => {
    dab(ctx, x, y + 0.6, 4.2, 2.3, 0, '#2f2a36');
    dab(ctx, x, y, 3.5, 1.7, 0, '#8c97a8');
    line(ctx, [[x, y], [x + 0.6, y - 4], [x + 4, y - 6.2]], '#efe0b8', 1.5);
    const spark = 1.8 + Math.max(pose.charge, pose.strike) * 1.8 + pose.breath * 0.3;
    dab(ctx, x + 4.6, y - 6.6, spark, spark, 0, '#ff9d2e');
    dab(ctx, x + 4.6, y - 6.6, spark * 0.5, spark * 0.5, 0, '#fff6c4');
  }, 9);
  // Kopf mit kurzen Zangen und Fühlern.
  const f = 14.2 + lunge * 1.3;
  figure.limb([f - 2, 0, z - 3.6], [f + 1.4, 0, z - 4.6], 5.6, 4.6, '#6b4650', 0.5);
  beastEyes(figure, ctx, [f + 2.4, 3.4, z - 2.4], 1.9);
  for (const side of [-1, 1]) {
    figure.limb([f + 3.4, side * 2.2, z - 7.6], [f + 7, side * 1.2, z - 8.4], 1.1, 0.5, '#e8c890', 1);
    figure.limb([f, side * 2, z + 0.8], [f + 3.6, side * 5, z + 7], 0.7, 0.5, DARK, 1);
    figure.ball([f + 3.6, side * 5, z + 7.4], 1.35, BRASS, 1.2);
  }
  if (pose.strike > 0.8) figure.mark([f + 9, 0, z - 3], (x, y) => { dab(ctx, x, y, 4.6, 4, 0, '#ff9d2e'); dab(ctx, x, y, 3, 2.6, 0, heat); }, 5);
}

const HIDE = '#3d8fc0';
const BELLY = '#f3c98a';

/** Flugdrache mit Schutzbrille und Ledergeschirr. Er schwebt, die Flughöhe gibt die Karte dazu. */
export function skyDrake(figure: Figure, ctx: Ctx, pose: BeastPose, column: number): void {
  // Auch im Stehen und im Kampf schlagen die Flügel weiter.
  const beat = pose.moving ? pose.phase : column < 2 ? column * Math.PI : ((column - 10) / 6) * Math.PI * 2;
  const flap = Math.cos(beat);
  const z = 14 - flap * 1.5;
  const reach = pose.strike * 3 - pose.charge * 2.4;
  figure.limb([-7, 0, z - 1], [5.6, 0, z + 0.4], 5.8, 7, HIDE);
  figure.limb([-4.6, 0, z - 2.6], [6, 0, z - 1.4], 4.4, 5.4, BELLY, 0.4);
  // Schwanz in drei Gliedern mit Pfeilspitze.
  const sway = Math.sin(beat) * 1.8;
  const tail: readonly BodyPoint[] = [[-10, 0, z - 1.4], [-17, sway * 0.4, z - 4.4], [-23.4, sway, z - 3.6], [-28, sway * 1.4, z + 0.6]];
  tail.slice(1).forEach((to, i) => figure.limb(tail[i] ?? to, to, 3.8 - i * 1.1, 2.7 - i, HIDE, -0.2));
  figure.mark([-28, sway * 1.4, z + 0.6], () => {
    const at = (d: number, s: number, up: number): readonly [number, number] => figure.screen([-28 - d, sway * 1.4 + s, z + 0.6 + up]);
    poly(ctx, [at(-1.4, -4.4, 0), at(5.6, 0, 3.2), at(-1.4, 4.4, 0), at(0, 0, -1)], DARK);
    poly(ctx, [at(-0.6, -3.2, 0), at(4.6, 0, 2.6), at(-0.6, 3.2, 0)], '#e8803c');
  });
  for (const side of [-1, 1]) {
    // Angezogene Beine mit Krallen.
    figure.limb([-4, side * 4, z - 4], [-6.6, side * 4.4, z - 8.6], 2.4, 1.5, HIDE, 0.1);
    figure.limb([5, side * 4, z - 4], [7.4, side * 4.4, z - 8], 1.9, 1.3, HIDE, 0.2);
    figure.ball([7.8, side * 4.4, z - 8.6], 1.5, '#fff0cf', 0.3);
    figure.ball([-7, side * 4.4, z - 9.2], 1.6, '#fff0cf', 0.2);
    wing(figure, ctx, side, z, flap);
  }
  // Geschirr und Rückenzacken.
  figure.limb([1.4, -6, z - 1], [1.4, 6, z - 1], 1.3, 1.3, '#7a4a2c', 0.6);
  for (const [f, up] of [[-9, 4.8], [-4.6, 6], [0, 6.8]] as const) figure.limb([f, 0, z + up], [f - 2.6, 0, z + up + 3.6], 1.7, 0.3, '#e8803c', 1);
  // Hals und Kopf: Vor dem Feuerstoß zieht er ihn ein.
  const head: BodyPoint = [15 + reach, 0, z + 11 + pose.charge * 2 - pose.strike * 3];
  figure.limb([8, 0, z + 3.4], [head[0] - 2, 0, head[2] - 1.4], 4.6, 3.6, HIDE, 0.5);
  figure.ball(head, 5.4, HIDE, 0.8);
  figure.limb([head[0] + 3.4, 0, head[2] - 0.8], [head[0] + 8, 0, head[2] - 1.6], 3.5, 2.5, HIDE, 1.2);
  figure.limb([head[0] + 3, 0, head[2] - 3.2 - pose.strike * 1.6], [head[0] + 6.8, 0, head[2] - 4.2 - pose.strike * 2.6], 2.3, 1.7, BELLY, 1.1);
  beastEyes(figure, ctx, [head[0] + 2.8, 3.7, head[2] + 1.9], 1.8);
  for (const side of [-1, 1]) {
    figure.limb([head[0] - 1.6, side * 2.8, head[2] + 3.8], [head[0] - 7, side * 4.8, head[2] + 9], 1.5, 0.35, '#ffe3a6', 1.4);
    if (figure.toward(1, side * 0.8) > 0) figure.mark([head[0] + 8.8, side * 1.4, head[2] - 0.6], (x, y) => dab(ctx, x, y, 0.6, 0.5, 0, DARK), 3);
  }
  // Brille auf der Stirn.
  figure.limb([head[0] + 1.4, -3.4, head[2] + 4.4], [head[0] + 1.4, 3.4, head[2] + 4.4], 1.2, 1.2, '#5d3a28', 2.6);
  for (const side of [-1, 1]) if (figure.toward(0.9, side * 0.3) > -0.1) figure.mark([head[0] + 3.2, side * 1.9, head[2] + 4.6], (x, y) => { dab(ctx, x, y, 2, 2, 0, DARK); dab(ctx, x, y, 1.6, 1.6, 0, BRASS); dab(ctx, x, y, 1, 1, 0, '#bfeaf6'); }, 4);
  if (pose.strike > 0.4) figure.mark([head[0] + 11, 0, head[2] - 3.4], (x, y) => {
    dab(ctx, x, y, 4.8 * pose.strike, 4 * pose.strike, 0, '#6fcdf2');
    dab(ctx, x, y, 3.4 * pose.strike, 2.8 * pose.strike, 0, '#bff2ff');
  }, 4);
}

/** Flughaut zwischen drei Fingern. */
function wing(figure: Figure, ctx: Ctx, side: number, z: number, flap: number): void {
  const at = (f: number, s: number, up: number): readonly [number, number] => figure.screen([f, side * s, z + up]);
  const root = at(4, 4, 4.4);
  const wrist = at(5, 15, 8 + flap * 9);
  const tips = [at(-1, 29, 6 + flap * 14), at(-8, 21, 2 + flap * 8), at(-9, 12, 1 + flap * 4)] as const;
  figure.mark([-1, side * 13, z + 6 + flap * 6], () => {
    const skin: (readonly [number, number])[] = [root, wrist, ...tips, at(-6, 4, 2)];
    ctx.lineJoin = 'round';
    const shape = (): void => {
      ctx.beginPath();
      skin.forEach(([x, y], i) => {
        const [px, py] = skin[i - 1] ?? [x, y];
        // Zwischen den Fingern hängt die Haut leicht nach innen.
        if (i > 2) ctx.quadraticCurveTo((x + px) / 2 * 0.86 + root[0] * 0.14, (y + py) / 2 * 0.86 + root[1] * 0.14, x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    };
    shape();
    ctx.strokeStyle = '#22304e';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = css(mix(mix(HIDE, BELLY, 0.4), flap > 0 ? '#ffffff' : '#22304e', flap > 0 ? 0.1 : 0.16));
    ctx.fill();
    for (const tip of tips) line(ctx, [wrist, tip], css(lit(HIDE, 0.44)), 1.2);
    line(ctx, [root, wrist, tips[0]], '#22304e', 3.6);
    line(ctx, [root, wrist, tips[0]], css(lit(HIDE, 0.86)), 2.2);
  }, side * figure.toward(0, 1) > 0 ? 2 : -2);
}

/** Heiler auf einem gutmütigen Reitkäfer, mit Blütenstab und leuchtendem Nektar. */
export function nectarHealer(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const z = 12 + pose.breath * 0.6 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * 1.1 : 0);
  sixLegs(figure, pose, [[7.6, 2.4], [0, 0.4], [-7, -2.4]], 7.4, 11, 1.5, '#5c8d7a', '#2f4a46');
  figure.limb([-6, 0, z - 3.4], [5, 0, z - 3.4], 7.8, 7, '#f1dcae', -0.3);
  figure.limb([-5, 0, z + 0.4], [2.4, 0, z + 0.4], 10.2, 9.4, '#57b8a0', 0.2);
  shellMarks(figure, ctx, () => [z + 0.4, 10.2], 10, -13, [[3, 0.95, 1.9], [-4, 1.15, 2.2], [-10, 0.8, 1.8]], 'rgba(255,244,214,0.92)');
  const f = 12.6;
  figure.limb([f - 1.4, 0, z - 1.6], [f + 1.6, 0, z - 2.6], 5.2, 4.2, '#f1dcae', 0.5);
  beastEyes(figure, ctx, [f + 2.4, 3.1, z - 0.8], 1.9);
  for (const side of [-1, 1]) {
    figure.limb([f, side * 1.9, z + 2.6], [f + 2.6, side * 4.6, z + 8], 0.7, 0.5, '#2f4a46', 1);
    figure.ball([f + 2.6, side * 4.6, z + 8.4], 1.3, '#ffb9d2', 1.2);
  }
  // Sattel mit Nektarkrügen an beiden Seiten.
  figure.limb([-3.6, 0, z + 10], [0.8, 0, z + 10], 3.6, 3.6, '#a5573a', 1.6);
  for (const side of [-1, 1]) {
    figure.ball([-4, side * 9.4, z + 2.4], 3.1, '#c9812f', 1.6);
    if (figure.toward(0, side) > -0.2) figure.mark([-4, side * 9.6, z + 5.2], (x, y) => { dab(ctx, x, y, 2.6, 1.3, 0, '#6d3f1c'); dab(ctx, x, y - 0.2, 2, 0.9, 0, '#ff9ec4'); }, 3);
  }
  rider(figure, ctx, z + 12, pose);
}

function rider(figure: Figure, ctx: Ctx, z: number, pose: BeastPose): void {
  const skin = '#74b8ea';
  const lean = pose.strike * 2 - pose.charge;
  for (const side of [-1, 1]) figure.limb([-1, side * 3, z], [3.6, side * 6, z - 5], 2, 1.7, '#fff3dc', 2);
  figure.limb([-1.6, 0, z + 0.6], [-1 + lean * 0.4, 0, z + 6.4], 4.6, 4, '#fff3dc', 2);
  figure.limb([2 + lean * 0.3, -1.6, z + 4], [2 + lean * 0.3, 1.6, z + 4], 1.6, 1.6, '#e88fb4', 3);
  const head: BodyPoint = [-0.6 + lean, 0, z + 14];
  figure.ball(head, 5.6, skin, 2.4);
  beastEyes(figure, ctx, [head[0] + 4.6, 2.4, head[2] + 0.6], 1.3, '#2a1c34', '#fffaf0');
  figure.ball([head[0] + 5.6, 0, head[2] - 0.9], 1.7, '#8fc4ea', 5);
  for (const side of [-1, 1]) figure.limb([head[0], side * 4.8, head[2]], [head[0] - 1.8, side * 8.8, head[2] + 3], 1.6, 0.4, skin, 2.6);
  // Haube aus einer großen rosa Blüte.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    figure.limb([head[0] - 0.4 + Math.cos(a) * 1.6, Math.sin(a) * 1.6, head[2] + 7], [head[0] - 1 + Math.cos(a) * 5, Math.sin(a) * 5.4, head[2] + 5.4], 1.7, 1.9, i % 2 ? '#f7a8c6' : '#ee8bb2', 3.2);
  }
  figure.ball([head[0] - 0.4, 0, head[2] + 8.4], 2, '#ffd75e', 4);
  // Stab mit Blütenkelch: Beim Heilen hebt er ihn und der Nektar leuchtet auf.
  const lift = pose.charge * 5 + pose.strike * 3;
  const hand: BodyPoint = [3.4 + lean + pose.strike * 2.4, 8, z + 4 + lift];
  figure.limb([-0.6 + lean * 0.5, 4, z + 6], hand, 1.8, 1.5, '#fff3dc', 3);
  figure.ball(hand, 1.9, skin, 3.4);
  figure.limb([-0.6 + lean * 0.5, -4, z + 6], [4, -4.6, z + 2.4], 1.8, 1.5, '#fff3dc', 2.6);
  figure.ball([4.2, -4.6, z + 2.2], 1.8, skin, 2.8);
  const tip: BodyPoint = [hand[0] + 1 + pose.strike * 5, 10, hand[2] + 13 - pose.strike * 4];
  figure.mark([hand[0], 8.4, hand[2] + 5], () => {
    const path = [figure.screen([hand[0] - 1, 7.4, hand[2] - 7]), figure.screen(tip)];
    line(ctx, path, DARK, 2.7);
    line(ctx, path, '#7fb45c', 1.6);
  }, 4);
  const glow = 1 + Math.max(pose.charge, pose.strike) * 0.8;
  figure.mark(tip, (x, y) => {
    for (const [dx, dy] of [[-2.6, 0.6], [2.6, 0.6], [-1.6, -2], [1.6, -2], [0, 1.8]] as const) dab(ctx, x + dx, y - 1 + dy, 2.2, 2, 0, '#f49ac0');
    dab(ctx, x, y - 1, 2 * glow, 2 * glow, 0, '#ffe27a');
    dab(ctx, x - 0.4, y - 1.6, 0.8, 0.8, 0, '#fffbe6');
  }, 5);
}
