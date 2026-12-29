import { css, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beastEyes, feeler, layered, patch, sixLegs, spotted } from './beastKit';
import { gleam, plate, scratch } from './plate';
import type { BodyPoint, Fabric, Figure } from './skeleton';
import { halo, spark } from './weapons';

const DARK = '#3a2430';
const BRASS = '#e2b04a';

/** Sprengkäfer: kugelrunder roter Panzer mit genietetem Eisenband und einer Lunte, die beim Angriff sprüht. */
export function blastBeetle(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const lunge = pose.strike * 5 - pose.charge * 2.4;
  const z = 14 + pose.breath * 0.7 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * 0.9 : 0) + pose.charge * 1.6;
  const heat = Math.max(pose.charge, pose.strike);
  sixLegs(figure, pose, [[8.4, 2.6], [0.6, 0.6], [-7.6, -2.6]], 8, 13, 1.7, '#8a5a44', DARK);
  // Unter dem Panzer glimmt es zwischen den Bauchringen, je näher der Schlag kommt.
  const seam = patch(mix('#6d3426', '#ffd75e', heat), 'plain');
  figure.limb([-7.6 + lunge, 0, z - 5], [6 + lunge, 0, z - 5], 8.6, 7.6, mix('#b5613a', '#ff9d3e', heat * 0.7), -0.3, { part: 'bauch', mat: 'shell', decal: (f) => ((f + 40) % 3.4 < 0.7 ? seam : null) });
  const iron = patch('#7d8698', 'metal', false);
  const rivet = patch('#d5dce6', 'metal');
  const dark = patch('#4a1a24', 'shell');
  const spots = spotted([[5 + lunge, 7.4, z + 8.2, 2.5], [-9.4 + lunge, 7, z + 8.6, 2.6], [4.4 + lunge, 11, z + 0.8, 2.1], [-8 + lunge, 11.4, z, 2.4], [-14.4 + lunge, 3.6, z + 5.6, 1.9]], dark);
  figure.limb([-5.4 + lunge, 0, z + 1], [2.8 + lunge, 0, z + 1], 11.8, 11, '#dc4a38', 0.3, {
    part: 'panzer', mat: 'shell', ink: 0.55, decal: layered((f, s, up) => {
      const along = f - lunge;
      if (Math.abs(along + 1.9) < 1.5) return Math.abs(along + 1.9) < 0.42 && Math.hypot(((Math.abs(s) + 0.8) % 3.6) - 1.8, along + 1.9) < 0.42 ? rivet : iron;
      if (Math.abs(s) < 0.34 && up > z) return dark;
      return up < z - 4.6 ? patch('#8c2c2a', 'shell') : null;
    }, spots),
  });
  // Halsschild mit hellen Flecken.
  figure.limb([9.6 + lunge, -3.4, z + 0.8], [9.6 + lunge, 3.4, z + 0.8], 6.2, 6.2, DARK, 0.4, { part: 'halsschild', mat: 'shell', decal: spotted([[12.6 + lunge, 6.4, z + 4.2, 2]], patch('#f2d9a0', 'shell')) });
  // Lunte in einer Messingfassung.
  const top: BodyPoint = [-1.9 + lunge, 0, z + 12.4];
  figure.limb(top, [top[0], 0, top[2] + 1.6], 3.3, 2.6, BRASS, 1, { part: 'fassung', mat: 'metal' });
  figure.tube([[top[0], 0, top[2] + 2.4], [top[0] + 0.8, 0, top[2] + 6], [top[0] + 3, 1, top[2] + 8.6]], [0.9, 0.8, 0.6], '#efe0b8', 1.4, { part: 'lunte', mat: 'wood', ink: 0.3, decal: (_, __, up) => ((up * 0.9) % 1 < 0.35 ? patch('#b89a62', 'cloth') : null) });
  figure.mark([top[0] + 3.2, 1, top[2] + 9.2], (x, y) => spark(ctx, x, y, 2.6 + heat * 2.4 + pose.breath * 0.4), 9);
  // Kopf mit kurzen Zangen und Fühlern.
  const f = 14.6 + lunge * 1.3;
  figure.limb([f - 1, 0, z - 1.4], [f + 2, 0, z - 2.2], 5.4, 4.5, '#4c3040', 0.5, { part: 'kopf', mat: 'shell', decal: (hf, s, up) => (hf > f + 2 && up < z - 4.4 && Math.abs(s) < 2 ? patch('#7a4a44', 'shell') : null) });
  beastEyes(figure, ctx, [f + 3.2, 3.5, z - 0.4], 2, '#6d3c20', '#fff8e2', '#4c3040', pose.blink);
  for (const side of [-1, 1]) {
    feeler(figure, [[f + 0.6, side * 2, z + 2.6], [f + 2.6, side * 4, z + 6.6], [f + 5, side * 6.4, z + 8 + pose.breath * 0.6]], 0.8, DARK, BRASS, `fuehler${side}`);
    figure.tube([[f + 4.6, side * 2, z - 4], [f + 8, side * (3.2 + pose.charge * 1.6), z - 4.4], [f + 9.6, side * (0.8 + pose.charge * 1.4), z - 4.8]], [1.3, 1.1, 0.24], '#ffe3a6', 1, { part: `zange${side}`, mat: 'shell' });
  }
  if (pose.strike > 0.8) figure.mark([f + 10, 0, z - 3], (x, y) => { halo(ctx, x, y, 12, '#ff9d2e'); spark(ctx, x, y, 5.4); }, 5);
}

const HIDE = '#3d8fc0';
const BELLY = '#f3c98a';

/** Flugdrache mit Schuppen, Schutzbrille und Ledergeschirr. Er schwebt, die Flughöhe gibt die Karte dazu. */
export function skyDrake(figure: Figure, ctx: Ctx, pose: BeastPose, column: number): void {
  // Auch im Stehen und im Kampf schlagen die Flügel weiter.
  const beat = pose.moving ? pose.phase : column < 4 ? (column / 4) * Math.PI * 2 : ((column - 14) / 6) * Math.PI * 2;
  const flap = Math.cos(beat);
  const z = 14 - flap * 1.5;
  const reach = pose.strike * 3 - pose.charge * 2.4;
  const sway = Math.sin(beat) * 1.8;
  const head: BodyPoint = [15 + reach, 0, z + 11 + pose.charge * 2 - pose.strike * 3];
  const scale = patch(mix(HIDE, '#1f3f74', 0.34), 'shell');
  const ridge = patch(mix(BELLY, '#a8683a', 0.36), 'shell');
  const plateOf = patch(BELLY, 'shell', false);
  // Helle Bauchplatten, sonst Schuppen in versetzten Reihen.
  const skin = (f: number, s: number, up: number): ReturnType<typeof patch> | null => {
    const under = f < 8 ? up < z - 2.4 - Math.abs(s) * 0.12 && f > -12 : f < head[0] - 1 && up < z + 1.4 + (f - 8) * 1.1 && Math.abs(s) < 3;
    if (under) return (f * 0.62 + up * 0.3 + 40) % 1.6 < 0.24 ? ridge : plateOf;
    const row = Math.floor((up + f * 0.25 + 60) / 1.7);
    const cell = ((f * 0.9 + (row % 2) * 1.05 + 60) % 2.1) - 1.05;
    const rise = ((up + f * 0.25 + 60) % 1.7) / 1.7;
    return Math.abs(Math.hypot(cell / 1.05, rise - 1) - 0.94) < 0.13 && Math.abs(s) > 1.2 ? scale : null;
  };
  const hide: Fabric = { part: 'drache', mat: 'skin', soft: 1.1, ink: 0.5, decal: skin };
  figure.limb([-7, 0, z - 1], [5.6, 0, z + 0.4], 5.8, 7, HIDE, 0, hide);
  figure.tube([[6, 0, z + 2], [10.4, 0, z + 6.4], [head[0] - 2, 0, head[2] - 1.4]], [6, 4.4, 3.8], HIDE, 0, hide);
  figure.ball(head, 5.2, HIDE, 0, hide);
  figure.limb([head[0] + 2.4, 0, head[2] - 0.8], [head[0] + 7.6, 0, head[2] - 1.6], 3.6, 2.5, HIDE, 0, hide);
  for (const side of [-1, 1]) {
    figure.ball([head[0] + 8.2, side * 1.5, head[2] - 0.2], 1.1, HIDE, 0, hide);
    // Angezogene Beine mit kräftigem Schenkel und Krallen.
    figure.limb([-4, side * 4.2, z - 3], [-7, side * 4.8, z - 8], 3, 1.5, HIDE, 0, { part: `keule${side}`, mat: 'skin' });
    figure.limb([5, side * 4.2, z - 3.4], [7.6, side * 4.8, z - 8], 2.3, 1.3, HIDE, 0.1, { part: `pfote${side}`, mat: 'skin' });
    for (const o of [-1, 0, 1]) {
      figure.tube([[7.8, side * 4.8 + o, z - 8.4], [9.8, side * 4.8 + o * 1.5, z - 9.6]], [0.8, 0.16], '#fff0cf', 0.4, { part: `kralle${side}${o}`, mat: 'shell', ink: 0.28 });
      figure.tube([[-7, side * 4.8 + o, z - 8.4], [-5, side * 4.8 + o * 1.5, z - 9.8]], [0.8, 0.16], '#fff0cf', 0.4, { part: `klaue${side}${o}`, mat: 'shell', ink: 0.28 });
    }
    wing(figure, side, z, flap);
  }
  // Schwanz mit Pfeilspitze.
  figure.tube([[-9, 0, z - 1.4], [-14, sway * 0.2, z - 3.6], [-19, sway * 0.6, z - 4.4], [-24, sway, z - 3.2], [-28, sway * 1.4, z + 0.6]], [4.6, 3.6, 2.7, 1.8, 0.8], HIDE, 0, hide);
  plate(figure, [[-26.8, sway * 1.4 - 4.4, z], [-34, sway * 1.6, z + 4.6], [-26.8, sway * 1.4 + 4.4, z], [-28.6, sway * 1.4, z + 0.6]], '#e8803c', 0.4);
  // Rückenzacken vom Nacken bis zum Schwanz.
  for (const [f, up, r] of [[9.6, 11.4, 1.2], [4.6, 8.8, 1.6], [0, 7, 1.9], [-5, 5.6, 1.8], [-10, 3, 1.4], [-15, 0, 1], [-20, -1.6, 0.8]] as const) figure.tube([[f, 0, z + up - 1], [f - 1.4, 0, z + up + r], [f - 3.2, 0, z + up + r * 2]], [r, r * 0.8, 0.14], '#e8803c', 0.8, { part: `zacke${f}`, mat: 'shell', ink: 0.34 });
  // Geschirr mit Schnalle und Satteltasche.
  figure.loop([1.6, 0, z], 0.4, 7.4, 1, '#7a4a2c', 0.8, { part: 'geschirr', mat: 'leather' });
  figure.tube([[1.6, -7.2, z + 1], [1.6, -5, z + 6], [1.6, 0, z + 7.8], [1.6, 5, z + 6], [1.6, 7.2, z + 1], [1.6, 4.6, z - 5.4], [1.6, -4.6, z - 5.4], [1.6, -7.2, z + 1]], [0.9], '#7a4a2c', 0.8, { part: 'geschirr', mat: 'leather', ink: 0.34 });
  for (const side of [-1, 1]) figure.limb([-1.4, side * 7.2, z + 1.6], [1.4, side * 7.2, z + 1.4], 1.9, 1.9, '#a8683a', 0.8, { part: `tasche${side}`, mat: 'leather' });
  // Unterkiefer öffnet sich zum Feuerstoß.
  figure.limb([head[0] + 2.4, 0, head[2] - 3.2 - pose.strike * 1.6], [head[0] + 6.8, 0, head[2] - 4 - pose.strike * 2.8], 2.2, 1.6, BELLY, 0.4, { part: 'kiefer', mat: 'skin' });
  beastEyes(figure, ctx, [head[0] + 2.8, 3.7, head[2] + 1.9], 1.9, '#c9702a', '#fff8e2', css(mix(HIDE, '#1f3f74', 0.3)), pose.blink);
  for (const side of [-1, 1]) {
    figure.tube([[head[0] - 1.6, side * 2.8, head[2] + 3.4], [head[0] - 4.6, side * 4.4, head[2] + 6.4], [head[0] - 8.2, side * 4.6, head[2] + 9.6]], [1.6, 1.1, 0.2], '#ffe3a6', 1, { part: `horn${side}`, mat: 'shell', decal: (_, __, up) => ((up * 0.8) % 1 < 0.22 ? patch('#cfa45e', 'shell') : null) });
    if (figure.toward(1, side * 0.8) > 0) figure.mark([head[0] + 9, side * 1.5, head[2]], (x, y) => gleam(ctx, x, y, 0.36, 0.3, DARK), 3);
  }
  // Brille auf der Stirn.
  figure.tube([[head[0] - 1, -5, head[2] + 2.4], [head[0] + 2, -2.8, head[2] + 4.6], [head[0] + 2.4, 0, head[2] + 5], [head[0] + 2, 2.8, head[2] + 4.6], [head[0] - 1, 5, head[2] + 2.4]], [0.8], '#5d3a28', 1.4, { part: 'riemen', mat: 'leather', ink: 0.3 });
  for (const side of [-1, 1]) if (figure.toward(0.9, side * 0.3) > -0.1) figure.mark([head[0] + 3.4, side * 1.9, head[2] + 5], (x, y) => { gleam(ctx, x, y, 1.8, 1.8, BRASS); gleam(ctx, x, y, 1.1, 1.1, '#bfeaf6'); }, 4);
  if (pose.strike > 0.4) figure.mark([head[0] + 12, 0, head[2] - 3.4], (x, y) => {
    halo(ctx, x, y, 11 * pose.strike, '#6fcdf2');
    gleam(ctx, x, y, 3.6 * pose.strike, 3 * pose.strike, '#8fe0ff', true);
  }, 4);
}

/** Flughaut zwischen drei Fingern, mit Licht von oben und feinen Adern. */
function wing(figure: Figure, side: number, z: number, flap: number): void {
  const at = (f: number, s: number, up: number): BodyPoint => [f, side * s, z + up];
  const [root, wrist] = [at(4, 4, 4.4), at(5, 15, 8 + flap * 9)];
  const tips = [at(-1, 29, 6 + flap * 14), at(-8, 21, 2 + flap * 8), at(-9, 12, 1 + flap * 4)] as const;
  figure.sheet([root, wrist, ...tips, at(-6, 4, 2)], (spots, ctx) => {
    const base = spots[0] ?? [0, 0];
    const palm = spots[1] ?? [0, 0];
    const shape = (): void => {
      ctx.beginPath();
      spots.forEach(([x, y], i) => {
        const [px, py] = spots[i - 1] ?? [x, y];
        // Zwischen den Fingern hängt die Haut leicht nach innen.
        if (i > 2) ctx.quadraticCurveTo((x + px) / 2 * 0.86 + base[0] * 0.14, (y + py) / 2 * 0.86 + base[1] * 0.14, x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    };
    shape();
    ctx.strokeStyle = '#22304e';
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    const membrane = ctx.createLinearGradient(base[0], base[1], spots[2]?.[0] ?? 0, spots[2]?.[1] ?? 0);
    const tone = mix(mix(HIDE, BELLY, 0.42), flap > 0 ? '#ffffff' : '#22304e', flap > 0 ? 0.12 : 0.14);
    membrane.addColorStop(0, css(mix(tone, '#1f3f74', 0.3)));
    membrane.addColorStop(0.5, css(tone));
    membrane.addColorStop(1, css(mix(tone, '#e8803c', 0.42)));
    ctx.fillStyle = membrane;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (const tip of spots.slice(2, 5)) for (const k of [0.36, 0.6, 0.82]) {
      const [x, y] = [palm[0] + (tip[0] - palm[0]) * k, palm[1] + (tip[1] - palm[1]) * k];
      scratch(ctx, [[x, y], [x + (base[0] - x) * 0.3 + 1, y + 3.4]], 'rgba(34,48,78,0.3)', 0.34);
    }
    ctx.restore();
  }, 0.2);
  for (const [i, tip] of tips.entries()) figure.tube([wrist, [(wrist[0] + tip[0]) / 2, (wrist[1] + tip[1]) / 2, (wrist[2] + tip[2]) / 2 + 1], tip], [0.9, 0.66, 0.24], lit(HIDE, 0.5), 0.4, { part: `finger${side}${i}`, mat: 'skin', ink: 0.26 });
  figure.tube([root, at(5.6, 9, 7 + flap * 4), wrist], [2.2, 1.7, 1.2], HIDE, 0.5, { part: `arm${side}`, mat: 'skin' });
  figure.tube([wrist, [wrist[0] + 2.4, wrist[1] + side * 0.6, wrist[2] + 1.4]], [0.9, 0.12], '#ffe3a6', 0.7, { part: `daumen${side}`, mat: 'shell', ink: 0.28 });
}

/** Höhe des Sattels über dem Boden, dort sitzt die Heilerin. */
export const saddleHeight = (pose: BeastPose): number => 21.4 + pose.breath * 0.6 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * 1.1 : 0);

/** Gutmütiger Reitkäfer der Nektarheilerin mit Satteldecke und leuchtenden Nektarkrügen. */
export function nectarHealer(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const z = saddleHeight(pose) - 9.4;
  sixLegs(figure, pose, [[7.6, 2.4], [0, 0.4], [-7, -2.4]], 7.4, 11, 1.5, '#5c8d7a', '#2f4a46');
  figure.limb([-6, 0, z - 3.4], [5, 0, z - 3.4], 7.8, 7, '#f1dcae', -0.3, { part: 'bauch', mat: 'shell', decal: (f) => ((f + 40) % 3 < 0.5 ? patch('#cfa878') : null) });
  const cream = patch('#fff1cf', 'shell');
  const cloth = patch('#d9628c', 'cloth', false);
  const hem = patch('#ffe08a', 'cloth');
  figure.limb([-5, 0, z + 0.4], [2.4, 0, z + 0.4], 10.2, 9.4, '#4fb79d', 0.2, {
    part: 'panzer', mat: 'shell', ink: 0.5, decal: layered((f, s, up) => {
      // Bestickte Satteldecke über dem Rücken.
      const reach = Math.abs(f + 1.6);
      if (reach < 4.6 && up > z + 1.6) return reach > 3.8 || up < z + 2.6 ? hem : (Math.abs(s) + f + 20) % 3 < 0.5 ? hem : cloth;
      return Math.abs(s) < 0.3 && up > z ? patch('#2f7a6c', 'shell') : null;
    }, spotted([[5.6, 6.6, z + 3.4, 1.7], [-10.4, 6.4, z + 4.4, 2], [-12.6, 4.4, z - 1, 1.6]], cream, patch('#2f7a6c', 'shell'))),
  });
  const f = 12.6;
  figure.limb([f - 1.4, 0, z - 1.6], [f + 1.6, 0, z - 2.6], 5.2, 4.2, '#f1dcae', 0.5, { part: 'kopf', mat: 'skin', decal: spotted([[f + 4.4, 2.8, z - 4.4, 1.1]], patch('#f2a99a', 'skin')) });
  beastEyes(figure, ctx, [f + 2.6, 3.1, z - 0.8], 1.9, '#3f7a6a', '#fff8e2', '#e2c48e', pose.blink);
  for (const side of [-1, 1]) feeler(figure, [[f, side * 1.9, z + 2.6], [f + 1.4, side * 3, z + 6], [f + 3, side * 4.8, z + 8.4 + pose.breath * 0.5]], 0.7, '#2f4a46', '#ffb9d2', `fuehler${side}`);
  if (figure.toward(1, 0) > 0.1) figure.mark([f + 5.6, 0, z - 4.2], (x, y) => scratch(ctx, [[x - 1.6, y - 0.4], [x, y + 0.3], [x + 1.6, y - 0.4]], '#7a4a3a', 0.46), 3);
  for (const side of [-1, 1]) {
    // Nektarkrug mit Deckel, aus dem es rosa schimmert.
    const jug: BodyPoint = [-4, side * 9.6, z + 1.6];
    figure.limb(jug, [jug[0], jug[1], jug[2] + 1.6], 3, 2.5, '#c9812f', 0.8, { part: `krug${side}`, mat: 'metal', decal: (_, __, up) => (Math.abs(up - jug[2] - 0.6) < 0.5 ? patch('#f3d38a', 'metal') : null) });
    if (figure.toward(0, side) > -0.2) figure.mark([jug[0], jug[1], jug[2] + 5.2], (x, y) => { halo(ctx, x, y - 1, 4, '#ff9ec4'); gleam(ctx, x, y, 2, 1.1, '#ff9ec4', true); }, 3);
  }
}
