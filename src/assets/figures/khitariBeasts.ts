import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { BeastPose } from './beastKit';
import { beastEyes, feeler, layered, patch, sixLegs, spotted } from './beastKit';
import { fillPlate, gleam } from './plate';
import type { BodyPoint, Fabric, Figure } from './skeleton';
import { halo } from './weapons';

const DARK = '#4a2418';
const HORN = '#ffe3a6';
const RIDGED = (_: number, __: number, z: number): ReturnType<typeof patch> | null => ((z * 0.6 + 40) % 1 < 0.18 ? patch('#d2ab66') : null);

const bounce = (pose: BeastPose, height: number): number => pose.breath * 0.6 + (pose.moving ? Math.abs(Math.sin(pose.phase)) * height : 0);

/** Zangen oder Klauen: zwei gebogene Bögen je Seite mit Zahn. `open` spreizt sie. */
function pincers(figure: Figure, root: BodyPoint, length: number, spread: number, open: number, r: number, color: string): void {
  for (const side of [-1, 1]) {
    const at = (k: number, aside: number, up = 0): BodyPoint => [root[0] + length * k, side * aside, root[2] + up];
    const fabric: Fabric = { part: `zange${side}`, mat: 'shell', soft: 0.4 };
    const wide = root[1] + spread + open;
    figure.tube([at(0, root[1]), at(0.3, wide * 0.94), at(0.62, wide), at(1, root[1] * 0.4 + open * 0.8, -0.6)], [r, r * 1.04, r * 0.8, r * 0.14], color, 0.8, fabric);
    figure.tube([at(0.56, wide * 0.96), at(0.66, wide * 0.6)], [r * 0.56, r * 0.12], color, 0.8, fabric);
  }
}

/** Saboteur-Käfer: flach, dunkel und schnell, mit Glutkrügen auf dem Rücken. */
export function saboteurBeetle(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const lunge = pose.strike * 5 - pose.charge * 2.6;
  const z = 7.6 + bounce(pose, 0.8);
  sixLegs(figure, pose, [[8, 3.4], [-0.4, 0.4], [-8.4, -3.4]], 5.4, 12.4, 1.4, '#a5662c', DARK);
  const groove = patch('#33203a', 'shell');
  const gold = patch('#f2b544', 'shell');
  figure.limb([-11 + lunge, 0, z - 0.6], [2 + lunge, 0, z], 6.4, 7.6, '#6a4470', 0.2, {
    part: 'panzer', mat: 'shell', ink: 0.5, decal: layered(spotted([[-1 + lunge, 5.6, z + 4.6, 1.7], [-8 + lunge, 5.2, z + 4, 1.8], [-14.6 + lunge, 3.4, z + 2.6, 1.4]], gold, groove), (_, s, up) => {
      if (up < z - 2.4) return patch('#a5662c', 'shell', false);
      // Längsrillen auf den Flügeldecken.
      return Math.abs(s) < 0.34 || Math.abs((Math.abs(s) + 0.4) % 2.1) < 0.22 ? groove : null;
    }),
  });
  figure.limb([6.4 + lunge, -2.4, z + 0.2], [6.4 + lunge, 2.4, z + 0.2], 5.6, 5.6, '#4c2f52', 0.3, { part: 'halsschild', mat: 'shell', decal: (f, s) => (f > 9.6 + lunge && Math.abs(s) < 6 ? gold : null) });
  figure.limb([10 + lunge, 0, z - 0.8], [13.4 + lunge, 0, z - 1.8], 5, 3.8, '#7a4a2c', 0.5, { part: 'kopf', mat: 'shell', decal: (f, s) => (Math.abs(s) < 0.4 && f > 11 + lunge ? patch('#4a2418') : null) });
  beastEyes(figure, ctx, [14 + lunge, 3.1, z + 0.2], 1.6, '#5a1f1a', '#ffd36b', '#5d3520', pose.blink);
  pincers(figure, [15 + lunge, 2.8, z - 2.4], 9.6, 1.6, pose.charge * 2.8 - pose.strike * 1.2, 1.6, HORN);
  for (const side of [-1, 1]) feeler(figure, [[13 + lunge, side * 1.8, z + 2.4], [15.4 + lunge, side * 4, z + 6], [18 + lunge, side * 6.4, z + 7.6]], 0.66, DARK, '#a5662c', `fuehler${side}`);
  // Zwei Glutkrüge unter gekreuzten Gurten.
  figure.tube([[-5 + lunge, -7.2, z + 1], [-5 + lunge, -4.4, z + 6.4], [-5 + lunge, 0, z + 7.6], [-5 + lunge, 4.4, z + 6.4], [-5 + lunge, 7.2, z + 1]], [0.9], '#4a2f26', 1, { part: 'gurt', mat: 'leather' });
  for (const side of [-1, 1]) {
    const foot: BodyPoint = [-5 + lunge, side * 3.6, z + 8.2];
    figure.limb(foot, [foot[0], foot[1], foot[2] + 1.4], 3.3, 2.6, '#a85a34', 2, { part: `krug${side}`, mat: 'plain', decal: (_, __, up) => (Math.abs(up - foot[2] - 0.4) < 0.4 ? patch('#f0c87a', 'plain') : null) });
    figure.limb([foot[0], foot[1], foot[2] + 3.6], [foot[0], foot[1], foot[2] + 3.8], 2, 2.2, '#7a3f26', 2.2, { part: `rand${side}`, flat: 0.6 });
    figure.mark([foot[0], foot[1], foot[2] + 4.4], (x, y) => {
      halo(ctx, x, y - 1, 6, '#ff8a2a');
      gleam(ctx, x, y, 1.7, 0.9, '#ff8a2a', true);
      gleam(ctx, x + 0.2, y - 2 - pose.breath * 0.6, 0.7, 1.3, '#ffd75e', true);
    }, 7);
  }
}

/** Spuck-Kreatur: aufgerichtete Raupe mit prallem Saftbeutel, der vor dem Schuss anschwillt. */
export function spitter(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const wave = (i: number): number => (pose.moving ? Math.sin(pose.phase + i * 1.1) * 1.6 : pose.breath * 0.3 * i * 0.4);
  const recoil = pose.strike * 3 - pose.charge * 3.4;
  const head: BodyPoint = [12 + recoil, 0, 35.4];
  const ringsOf: readonly (readonly [number, number, number])[] = [[-23.6, 3.8, 3], [-19, 5, 4.8], [-13, 6.6, 6], [-6.4, 7.8, 7], [0.4, 9.6, 7.4], [5.6 + recoil * 0.2, 15.6, 7.2], [7.4 + recoil * 0.5, 23, 6.6], [9.4 + recoil * 0.8, 29.6, 6]];
  const rings = ringsOf.map(([f, z, r], i) => [f, z + wave(i), r] as const);
  const fold = patch('#7a4318', 'skin');
  const pale = patch('#f4d08c', 'skin', false);
  const eyeSpot = patch('#c8e04a', 'skin');
  // Jeder Ring trägt vorn und hinten eine Falte, an der Seite einen Augenfleck, unten helle Haut.
  const skin = (f: number, s: number, z: number): ReturnType<typeof patch> | null => {
    let [best, near] = [0, Infinity];
    rings.forEach(([rf, rz, r], i) => { const d = Math.hypot(f - rf, s, z - rz) / r; if (d < near) { near = d; best = i; } });
    const [rf, rz, r] = rings[best] ?? [0, 0, 1];
    const next = rings[best + 1] ?? rings[best] ?? [0, 0, 1];
    const [tf, tz] = [next[0] - rf, next[1] - rz];
    const length = Math.hypot(tf, tz) || 1;
    const along = ((f - rf) * tf + (z - rz) * tz) / length;
    const back = ((f - rf) * -tz + (z - rz) * tf) / length;
    if (best > 0 && best < 5 && Math.hypot(along, back - r * 0.16) < r * 0.24 && Math.abs(s) > r * 0.6) return Math.hypot(along, back - r * 0.16) < r * 0.13 ? fold : eyeSpot;
    if (back < -r * 0.42) return Math.abs(along % 1.8) < 0.3 ? fold : pale;
    return Math.abs(along) > r * 0.62 && back > -r * 0.3 && best < rings.length - 1 && along > 0 ? fold : null;
  };
  const flesh: Fabric = { part: 'raupe', mat: 'skin', soft: 0.7, ink: 0.5, decal: skin };
  rings.forEach(([f, z, r], i) => {
    figure.ball([f, 0, z], r, i % 2 ? '#e0a03c' : '#c67f30', 0, flesh);
    // Borsten auf dem Rücken, unten Stummelfüße.
    if (i > 0) for (const s of [-0.5, 0, 0.5]) figure.tube([[f - (i > 4 ? r * 0.8 : 0), s * r, z + (i > 4 ? r * 0.3 : r * (0.96 - Math.abs(s) * 0.3))], [f - 2.6 - (i > 4 ? r * 0.7 : 0), s * r * 1.8, z + r + 3.6 - Math.abs(s) * 3 - (i > 4 ? r * 0.6 : 0)]], [1.1, 0.1], s === 0 ? '#6b3a1c' : '#8a5024', 0.8, { part: `borste${i}${s}`, mat: 'shell', ink: 0.3 });
    if (i > 0 && i < 5) for (const side of [-1, 1]) {
      const step = wave(i + side) * 0.7;
      figure.limb([f, side * r * 0.66, z - r * 0.5], [f + 0.6 + step, side * (r * 0.86), 1.4], 2.1, 1.7, '#c67f30', 0.1, { part: `fuss${i}${side}`, mat: 'skin' });
      figure.limb([f + 0.6 + step, side * (r * 0.86), 1], [f + 1.8 + step, side * (r * 0.9), 0.8], 1.6, 1.2, DARK, 0.2, { part: `sohle${i}${side}`, mat: 'shell' });
    }
  });
  figure.ball(head, 6.2, '#e0a03c', 0.2, flesh);
  // Der Beutel leuchtet grün durch die Haut, darin steigen Blasen auf.
  const swell = 6.2 + pose.charge * 3 - pose.strike * 1.4;
  const sac: BodyPoint = [12.4 + recoil * 0.4, 0, 19.4];
  const vein = patch(mix('#8aa82c', '#d8f06a', pose.charge), 'skin');
  figure.limb([sac[0] - 1, 0, sac[2] + 1.6], [sac[0], 0, sac[2] - 0.8], swell * 0.8, swell, mix('#b8cf3e', '#f0ff8a', pose.charge * 0.7), 0.6, {
    part: 'beutel', mat: 'shell', decal: layered(spotted([[sac[0] + swell * 0.8, swell * 0.4, sac[2] - swell * 0.4, 1.2], [sac[0] + swell * 0.9, 0.9, sac[2] + swell * 0.2, 0.9], [sac[0] + swell * 0.4, swell * 0.8, sac[2] + 0.4, 0.8]], patch('#f4ffb4', 'shell')), (_, s, z) => (Math.abs(Math.sin(s * 1.1 + z * 0.5)) < 0.09 ? vein : null)),
  });
  if (pose.charge > 0.5) figure.mark(sac, (x, y) => halo(ctx, x, y, swell * 1.7, '#d8f06a'), 9);
  // Rüsselförmiges Maul, schräg nach oben gerichtet, mit wulstigen Lippen.
  const mouth: BodyPoint = [head[0] + 11, 0, head[2] + 4 + pose.charge * 2];
  figure.tube([[head[0] + 3, 0, head[2]], [head[0] + 7.4, 0, head[2] + 1.4], mouth], [4.2, 3.2, 3], '#b87030', 0.4, { part: 'ruessel', mat: 'skin', soft: 0.6, decal: (f) => ((f + 40) % 2 < 0.4 ? fold : null) });
  figure.ball(mouth, 3.5, '#8a4a22', 0.8, { part: 'lippe', mat: 'skin', flat: 0.86 });
  figure.mark(mouth, (x, y) => {
    if (figure.toward(1, 0) > -0.5) { gleam(ctx, x, y - 0.4, 2.3, 1.9, '#3a1410'); gleam(ctx, x, y, 1.4, 1, '#c8e04a', true); }
    if (pose.strike > 0.4) { halo(ctx, x, y - 1, 9 * pose.strike, '#c8e04a'); gleam(ctx, x, y - 1, 3.4 * pose.strike, 3 * pose.strike, '#d8f06a', true); }
  }, 4);
  beastEyes(figure, ctx, [head[0] + 2.4, 4.4, head[2] + 2.4], 2.1, '#5a2a18', '#fff0a8', '#c67f30', pose.blink);
  for (const side of [-1, 1]) feeler(figure, [[head[0] - 1, side * 2.8, head[2] + 4.8], [head[0] - 1.6, side * 5, head[2] + 8.4], [head[0] - 3.8, side * 6.4, head[2] + 11]], 0.9, '#6b3a1c', '#c8e04a', `fuehler${side}`);
}

const AMBER = '#d18a30';
const SHELL = '#93492a';

/** Brutwächter: aufrechter, mächtiger Panzerkäfer mit Horn und Klauen, auf dem Rücken trägt er leuchtende Waben. */
export function broodGuard(figure: Figure, ctx: Ctx, pose: BeastPose): void {
  const step = pose.moving ? Math.sin(pose.phase) : 0;
  const lean = pose.strike * 6 - pose.charge * 2.8;
  const up = bounce(pose, 1.2) - pose.strike * 2;
  const edge = patch(mix(SHELL, '#2c120c', 0.5));
  const shine = patch(mix(SHELL, '#ffc878', 0.36));
  for (const side of [-1, 1]) {
    const lift = pose.moving ? Math.max(0, Math.cos(pose.phase) * side) * 3 : 0;
    const foot: BodyPoint = [step * side * 6 + 1, side * 8, 2.6 + lift];
    const knee: BodyPoint = [step * side * 3 + 3.6, side * 9, 10 + lift * 0.6];
    figure.limb([0, side * 6, 17 + up], knee, 5.4, 4, AMBER, 0, { part: `schenkel${side}`, mat: 'shell', decal: (_, __, z) => ((z * 0.34 + 40) % 1 < 0.13 ? patch('#8a5418') : null) });
    figure.limb(knee, foot, 3.6, 3.8, SHELL, 0.1, { part: `schiene${side}`, mat: 'shell', decal: (_, __, z) => (z < 4.4 + lift ? edge : null) });
    figure.ball([knee[0] + 2, knee[1], knee[2] + 0.6], 2.5, HORN, 0.4, { part: `knie${side}`, mat: 'shell' });
    for (const o of [-1.8, 0, 1.8]) figure.tube([[foot[0] + 2, foot[1] + o, foot[2] - 0.4], [foot[0] + 6.6, foot[1] + o * 1.4, 1 + lift]], [1.6, 0.4], o === 0 ? DARK : '#5d2f1e', 0.3, { part: `zehe${side}${o}`, mat: 'shell' });
  }
  // Bauch aus Platten, die sich überlappen, darüber die breite Brust.
  const crack = patch('#a8702c');
  figure.limb([0, 0, 18 + up], [lean * 0.4, 0, 28 + up], 9.4, 10, AMBER, 0, { part: 'bauch', mat: 'shell' });
  for (let i = 0; i < 4; i += 1) {
    const z = 13.6 + i * 4 + up;
    const f = 5.6 + lean * 0.2 + i * 0.7;
    figure.tube([[f - 1.4, -6.6, z + 0.8], [f + 1.6, -3, z], [f + 2, 0, z - 0.3], [f + 1.6, 3, z], [f - 1.4, 6.6, z + 0.8]], [2.2, 2.7, 2.8, 2.7, 2.2], i % 2 ? '#f6d490' : '#ecc278', 0.5 + i * 0.12, { part: `platte${i}`, mat: 'shell', decal: (_, s) => (Math.abs(s) < 0.2 ? crack : null) });
  }
  figure.limb([lean * 0.6, -6.4, 35 + up], [lean * 0.6, 6.4, 35 + up], 8.6, 8.6, SHELL, 0.4, { part: 'brust', mat: 'shell', soft: 0.8, decal: (f, s, z) => (Math.abs(s) < 0.32 && f > lean * 0.6 ? edge : Math.abs(z - 31.6 - up - Math.abs(s) * 0.3) < 0.34 ? shine : null) });
  // Pelzkragen unter dem Kopf.
  for (let i = 0; i < 9; i += 1) {
    const a = -1.5 + (i / 8) * 3;
    figure.tube([[lean * 0.7 + Math.cos(a) * 5, Math.sin(a) * 6, 41 + up], [lean * 0.7 + Math.cos(a) * 9.6, Math.sin(a) * 9.6, 37 + up - Math.cos(a) * 1.6]], [2.4, 0.5], i % 2 ? '#f4dcae' : '#dcb980', 0.8, { part: `pelz${i}`, mat: 'fur', ink: 0.34 });
  }
  // Rückenpanzer mit Waben voller Brut.
  figure.limb([-8 + lean * 0.3, 0, 22 + up], [-7 + lean * 0.6, 0, 38 + up], 10.4, 9.6, SHELL, -0.6, { part: 'ruecken', mat: 'shell', ink: 0.5, decal: (f, s, z) => (f < -4 && Math.abs(s) < 0.4 ? edge : Math.abs(((z - up) * 0.2 + Math.abs(s) * 0.03) % 1) < 0.07 ? edge : null) });
  for (const [s, z] of [[-4.4, 26], [4.4, 26], [0, 33], [-5, 39.4], [5, 39.4]] as const) {
    if (figure.toward(-1, s * 0.06) < 0.1) continue;
    figure.mark([-17 + lean * 0.5 + Math.abs(s) * 0.4, s, z + up], (x, y) => {
      const hex = (r: number, color: string): void => fillPlate(ctx, Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 3) * Math.PI) * r, y + Math.sin((i / 3) * Math.PI) * r] as const), color, { ink: 0.3 });
      halo(ctx, x, y, 7, '#ffb52e');
      hex(4, '#6d3418');
      hex(3.1, '#ffb52e');
      gleam(ctx, x - 0.2, y + 0.3, 1.5, 1.2, '#fff3cf', true);
    }, 9);
  }
  arms(figure, pose, lean, up);
  // Kopf tief zwischen den Schultern, mit großem geriffeltem Stirnhorn.
  const head: BodyPoint = [9 + lean, 0, 42 + up - pose.strike * 2];
  figure.limb([head[0] - 3, 0, head[2] + 0.6], [head[0] + 1, 0, head[2] - 1], 6.4, 5.4, AMBER, 1, { part: 'kopf', mat: 'shell' });
  figure.limb([head[0] - 3, 0, head[2] + 4], [head[0] - 0.2, 0, head[2] + 4.2], 5.6, 4.8, SHELL, 1.3, { part: 'stirn', mat: 'shell', decal: (_, s) => (Math.abs(Math.abs(s) - 2.6) < 0.3 ? shine : null) });
  figure.tube([[head[0] + 1.6, 0, head[2] + 4.8], [head[0] + 6, 0, head[2] + 7.8], [head[0] + 9, 0, head[2] + 12], [head[0] + 9.2, 0, head[2] + 17]], [2.9, 2.3, 1.5, 0.2], HORN, 1.8, { part: 'horn', mat: 'shell', soft: 0.6, decal: RIDGED });
  beastEyes(figure, ctx, [head[0] + 4.4, 3.4, head[2] + 0.2], 1.8, '#5a1f1a', '#ffe690', css(mix(SHELL, '#2c120c', 0.2)), pose.blink);
  pincers(figure, [head[0] + 4.4, 2, head[2] - 4], 5, 0.8, pose.charge, 1.1, HORN);
}

/** Zwei schwere Arme: Der rechte holt aus und schlägt, der linke schützt. */
function arms(figure: Figure, pose: BeastPose, lean: number, up: number): void {
  const edge = patch(mix(SHELL, '#2c120c', 0.5));
  for (const side of [-1, 1]) {
    const swing = pose.moving ? Math.sin(pose.phase) * -side * 4 : 0;
    const active = side > 0 ? 1 : 0.35;
    const raise = pose.charge * 20 * active + pose.strike * 6 * active;
    const shoulder: BodyPoint = [lean * 0.6, side * 13, 36 + up];
    const hand: BodyPoint = [6 + lean + swing + pose.strike * 9 * active - pose.charge * 4 * active, side * (17 - pose.strike * 6 * active), 18 + up + raise];
    const elbow: BodyPoint = [(shoulder[0] + hand[0]) / 2 - 1.4, side * 19, (shoulder[2] + hand[2]) / 2 + 1];
    // Schulterplatten in zwei Lagen, darauf ein Dorn.
    figure.ball([shoulder[0], side * 14.4, shoulder[2] - 1.6], 6.2, mix(SHELL, '#2c120c', 0.18), 0.7, { part: `schulter${side}`, mat: 'shell' });
    figure.ball([shoulder[0], side * 13, shoulder[2] + 1], 6, SHELL, 1.1, { part: `kappe${side}`, mat: 'shell', decal: (_, __, z) => (z < shoulder[2] - 1.2 ? edge : null) });
    figure.tube([[shoulder[0], side * 15, shoulder[2] + 4], [shoulder[0] - 0.4, side * 18, shoulder[2] + 7.4], [shoulder[0] - 1.6, side * 19.4, shoulder[2] + 11]], [2, 1.3, 0.2], HORN, 1.6, { part: `dorn${side}`, mat: 'shell', decal: RIDGED });
    figure.limb(shoulder, elbow, 4.2, 3.6, AMBER, 0.4, { part: `oberarm${side}`, mat: 'shell' });
    figure.ball(elbow, 3.7, DARK, 0.5, { part: `ellbogen${side}`, mat: 'shell' });
    figure.limb(elbow, hand, 3.8, 5, SHELL, 0.8, { part: `unterarm${side}`, mat: 'shell', decal: (f, _, z) => (((f + z) * 0.28 + 40) % 1 < 0.12 ? edge : null) });
    for (const o of [-2.8, 0, 2.8]) figure.tube([[hand[0] + 1.4, hand[1] + o, hand[2] - 1.4], [hand[0] + 5, hand[1] + o * 1.1, hand[2] - 2.4], [hand[0] + 8, hand[1] + o * 0.8 - side * 0.6, hand[2] - 6]], [1.9, 1.4, 0.2], HORN, 1.4, { part: `kralle${side}${o}`, mat: 'shell' });
  }
}
