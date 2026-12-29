import type { AnimalKind } from '../../core/contracts';
import { mix } from '../kit/color';
import { dab } from '../kit/surface';
import type { Surface } from '../kit/surface';
import { layered, patch, spotted } from './beastKit';
import type { Part, Steps } from './citizens';
import { paintCells } from './citizens';
import type { Decal } from './relief';
import type { BodyPoint, Fabric } from './skeleton';
import { Figure } from './skeleton';

export const ANIMAL_CELL = { width: 48, height: 46, foot: 11, scale: 3 } as const;
export const ANIMAL_CLIPS = { idle: { from: 0, count: 4 }, walk: { from: 4, count: 8 } } as const;
export const ANIMAL_COLUMNS = 12;

/** Schrittphase, Kopfsenkung beim Grasen (0..1) und Körperhub. */
interface Pose { phase: number; moving: boolean; graze: number; bob: number }

function poseOf(column: number): Pose {
  if (column < ANIMAL_CLIPS.walk.from) return { phase: 0, moving: false, graze: [0, 0.55, 1, 0.92][column] ?? 0, bob: 0 };
  const phase = ((column - ANIMAL_CLIPS.walk.from) / ANIMAL_CLIPS.walk.count) * Math.PI * 2;
  return { phase, moving: true, graze: 0, bob: Math.abs(Math.sin(phase)) };
}

function legs(figure: Figure, pose: Pose, front: number, back: number, side: number, top: number, r: number, color: string, hoof: string, stride: number): void {
  for (const [f, s, offset] of [[front, 1, 0], [front, -1, Math.PI], [back, 1, Math.PI], [back, -1, 0]] as const) {
    const swing = pose.moving ? Math.sin(pose.phase + offset) : 0;
    const lift = pose.moving ? Math.max(0, Math.cos(pose.phase + offset)) * top * 0.2 : 0;
    const foot: [number, number, number] = [f + swing * stride, s * side, 0.9 + lift];
    const knee: [number, number, number] = [f + swing * stride * 0.45 + 0.6, s * side, top * 0.5 + lift * 0.6];
    const name = `bein${f}${s}`;
    // Kräftiger Schenkel, schmales Gelenk, gespaltener Huf.
    figure.tube([[f, s * side * 0.8, top + 1.4], [f + 0.1, s * side * 0.96, top * 0.78], knee], [r * 2.1, r * 1.5, r * 0.92], color, -0.2, { part: name, mat: 'fur', soft: 0.6 });
    figure.tube([knee, [foot[0] - 0.2, foot[1], foot[2] + 1.2]], [r * 0.92, r * 0.66], mix(color, '#2a1a1c', 0.18), -0.2, { part: name, mat: 'fur', soft: 0.5 });
    for (const o of [-0.32, 0.32]) figure.limb([foot[0], foot[1] + o, foot[2] + 0.5], [foot[0] + 0.7, foot[1] + o, foot[2]], r * 0.66, r * 0.5, hoof, -0.1, { part: `${name}h`, mat: 'shell', soft: 0.1, ink: 0.26 });
  }
}

function eyes(figure: Figure, ctx: Surface['ctx'], f: number, s: number, z: number, r: number): void {
  for (const side of [-1, 1]) {
    if (figure.toward(0.35, side) < -0.05) continue;
    figure.mark([f, side * s, z], (x, y) => {
      dab(ctx, x, y, r * 1.36, r * 1.3, 0, 'rgba(255,236,206,0.6)');
      dab(ctx, x, y, r, r * 1.1, 0, '#1f1220');
      dab(ctx, x + r * 0.1, y + r * 0.4, r * 0.6, r * 0.36, 0, '#6d3c20');
      dab(ctx, x - r * 0.3, y - r * 0.35, r * 0.36, r * 0.36, 0, '#fff');
    }, 2.4);
  }
}

function deer(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#b9743f';
  const z = 13.6 + pose.bob * 0.9;
  legs(figure, pose, 5.2, -5.4, 2.1, 10.6, 1.05, '#9a5c33', '#3a2428', 3.6);
  const g = pose.graze;
  const head: BodyPoint = [9.8 + g * 1.6, 0, z + 7.3 - g * 15.5];
  const pale = patch('#efd3a8', 'fur', false);
  const flecks = spotted([[-5, 3, z + 2.2, 0.62], [-2.4, 3.3, z + 1.7, 0.6], [0.2, 3.2, z + 2.3, 0.62], [2.6, 3, z + 1.9, 0.55], [-3.8, 1.9, z + 3.5, 0.55], [-1, 1.9, z + 3.6, 0.55], [1.6, 1.8, z + 3.7, 0.5]], patch('#fff0d2', 'fur'));
  const under: Decal = (f, s, up) => (up < z - 2 - Math.abs(s) * 0.1 && f < 6 ? pale : f < -8 && Math.abs(s) < 2 && up < z + 2.4 ? pale : null);
  const coatOf: Fabric = { part: 'reh', mat: 'fur', soft: 1.1, decal: layered(flecks, under) };
  // Kruppe, Rippen, Schultern, Hals und Kopf wachsen zu einem Körper zusammen.
  figure.limb([-6, 0, z + 0.3], [-1, 0, z - 0.2], 4, 3.6, coat, 0, coatOf);
  figure.limb([-1, 0, z - 0.2], [4.6, 0, z + 0.4], 3.6, 4, coat, 0, coatOf);
  figure.tube([[5.6, 0, z + 1.4], [(6 + head[0]) / 2 + 0.6, 0, (z + 1.8 + head[2]) / 2], [head[0] - 0.4, 0, head[2] - 0.4]], [3.2, 2.3, 1.9], coat, 0, coatOf);
  figure.limb(head, [head[0] + 3.8 - g * 1.4, 0, head[2] - 1.3 - g * 2], 2.2, 1.25, coat, 0.2, coatOf);
  figure.tube([[-9, 0, z + 1.6], [-10.2, 0, z + 2.4 + (pose.moving ? 0.8 : 0)], [-10.8, 0, z + 1.4]], [1.2, 1, 0.3], '#fff3df', 0.2, { part: 'wedel', mat: 'fur' });
  figure.ball([head[0] + 4.7 - g * 1.6, 0, head[2] - 1.4 - g * 2.3], 0.8, '#2d1a22', 0.6, { part: 'nase', mat: 'shell', ink: 0.2 });
  eyes(figure, ctx, head[0] + 1, 1.9, head[2] + 0.5, 0.78);
  for (const side of [-1, 1]) {
    figure.tube([[head[0] - 1, side * 1.4, head[2] + 1.3], [head[0] - 1.6, side * 3.4, head[2] + 2.6], [head[0] - 2.4, side * 5, head[2] + 3]], [0.7, 1.15, 0.2], '#c98a55', 0.5, { part: `ohr${side}`, mat: 'fur', ink: 0.3 });
    figure.tube([[head[0] - 1, side * 2.6, head[2] + 2.3], [head[0] - 1.6, side * 4.1, head[2] + 2.9]], [0.5, 0.2], '#f2c6a8', 1.1, { part: `ohr${side}i`, ink: 0 });
    const at = (f: number, s: number, up: number): BodyPoint => [head[0] + f, side * s, head[2] + up];
    const horn: Fabric = { part: `geweih${side}`, mat: 'wood', soft: 0.2, ink: 0.3 };
    figure.tube([at(0, 1.1, 1.4), at(-1.4, 2.8, 3.4), at(-1, 4.8, 5.4), at(0.4, 5.6, 7.4)], [0.66, 0.6, 0.48, 0.14], '#e3c79a', 0.6, horn);
    figure.tube([at(-1, 2.2, 2.7), at(1.2, 2.9, 4.6)], [0.46, 0.12], '#e3c79a', 0.6, horn);
    figure.tube([at(-1.2, 4, 4.6), at(-3.2, 4.8, 6.6)], [0.46, 0.12], '#e3c79a', 0.6, horn);
  }
}

function boar(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#6d5148';
  const z = 7.8 + pose.bob * 0.7;
  legs(figure, pose, 4.4, -4.6, 2.3, 5.4, 1.15, '#4a3636', '#241820', 2.6);
  const drop = pose.graze * 2.8;
  const dark = patch('#4f3a38', 'fur');
  const light = patch('#8c6d5c', 'fur', false);
  const bristle: Fabric = { part: 'keiler', mat: 'fur', soft: 1.1, decal: (f, s, up) => (up < z - 2.4 ? dark : Math.hypot((f - 7) * 0.7, up - z + 1.6 + drop * 0.6) < 1.1 && Math.abs(s) > 1.6 ? light : null) };
  figure.limb([-4.8, 0, z], [3.8, 0, z + 0.9], 4.5, 5, coat, 0, bristle);
  figure.tube([[6, 0, z + 0.4 - drop * 0.4], [9.4, 0, z - 1.3 - drop], [12, 0, z - 2 - drop]], [4, 2.6, 1.7], coat, 0, bristle);
  figure.limb([12.4, 0, z - 2.2 - drop], [13, 0, z - 2.3 - drop], 1.75, 1.6, '#c08a80', 0.7, { part: 'ruessel', mat: 'skin', decal: (f, s) => (f > 12.8 && Math.abs(Math.abs(s) - 0.7) < 0.3 ? patch('#5a3034') : null) });
  // Borstenkamm vom Nacken bis zur Kruppe.
  for (let i = 0; i < 8; i += 1) {
    const f = 5.6 - i * 1.5;
    const top = z + 5.4 - Math.abs(i - 1.6) * 0.34;
    figure.tube([[f, 0, top - 0.8], [f - 0.9, (i % 2 ? 0.4 : -0.4), top + 0.7], [f - 2.1, (i % 2 ? 0.7 : -0.7), top + 1.7]], [1, 0.7, 0.1], i % 2 ? '#3c2a30' : '#54403f', 0.5, { part: `borste${i}`, mat: 'hair', ink: 0.26 });
  }
  eyes(figure, ctx, 8.4, 2.5, z + 0.8 - drop * 0.7, 0.66);
  for (const side of [-1, 1]) {
    figure.tube([[6, side * 2.3, z + 3 - drop * 0.4], [5.8, side * 3.4, z + 5 - drop * 0.4], [6.4, side * 3.8, z + 6.8 - drop * 0.4]], [1.3, 1.1, 0.2], '#5d4543', 0.7, { part: `ohr${side}`, mat: 'fur', ink: 0.3 });
    figure.tube([[10.8, side * 1.6, z - 2.8 - drop], [12, side * 2.7, z - 1.6 - drop], [11.6, side * 2.9, z + 0.6 - drop]], [0.62, 0.5, 0.1], '#fff4dc', 1, { part: `hauer${side}`, mat: 'shell', ink: 0.26 });
  }
  const wag = pose.moving ? Math.sin(pose.phase * 2) : pose.graze;
  figure.tube([[-9, 0, z + 1.4], [-10.6, 0.8 * wag, z + 0.6], [-11, 1.2 * wag, z - 1.2]], [0.6, 0.42, 0.6], '#3c2a30', 0, { part: 'schwanz', mat: 'hair', ink: 0.26 });
}

function rabbit(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#c9a88a';
  const hop = pose.moving ? Math.max(0, Math.sin(pose.phase)) * 4.4 : 0;
  const stretch = pose.moving ? Math.cos(pose.phase) : 0;
  const z = 3.6 + hop;
  const paw = '#d8bc9e';
  for (const side of [-1, 1]) {
    // Runde Keule und lange Hinterpfote, vorn kleine Pfoten.
    figure.ball([-2.4, side * 1.7, z + 0.2], 2.1, coat, 0.1, { part: `keule${side}`, mat: 'fur', ink: 0.3 });
    // Die Pfote hängt immer an der Keule, auch wenn sie sich beim Sprung nach hinten streckt.
    const heel = -2.7 - stretch * 1.7;
    figure.tube([[-2.6, side * 1.9, z - 0.6], [heel, side * 2, 0.95 + hop * 0.85], [heel + 2.4, side * 2.1, 0.7 + hop * 0.8]], [1.1, 0.86, 0.68], paw, 0.2, { part: `pfote${side}`, mat: 'fur', ink: 0.28 });
    figure.tube([[2.2, side * 1.1, z - 0.4], [2.8 + stretch * 1.8, side * 1.2, 0.9 + hop * 0.7], [3.5 + stretch * 1.8, side * 1.2, 0.7 + hop * 0.7]], [0.95, 0.62, 0.56], paw, 0, { part: `vorn${side}`, mat: 'fur', ink: 0.28 });
  }
  const head = z + 3.2 - pose.graze * 2.8;
  const cream = patch('#f3e2c8', 'fur', false);
  const fluff: Fabric = { part: 'hase', mat: 'fur', soft: 0.8, decal: (f, s, up) => (up < z - 1.3 || Math.hypot(f - 5.6, s, up - head + 1.3) < 1.5 ? cream : null) };
  figure.limb([-2.2, 0, z + 0.5], [2, 0, z + 0.3], 3, 2.3, coat, 0, fluff);
  figure.ball([3.9, 0, head], 2.2, coat, 0.1, fluff);
  for (const side of [-1, 1]) figure.ball([5, side * 0.7, head - 0.7], 0.95, '#e6cfb2', 0.2, fluff);
  figure.ball([-5, 0, z + 0.9], 1.6, '#fffaf0', 0.2, { part: 'blume', mat: 'wool' });
  figure.ball([5.9, 0, head - 0.3], 0.46, '#d98a8a', 0.8, { part: 'nase', mat: 'skin', ink: 0.16 });
  eyes(figure, ctx, 4.7, 1.6, head + 0.5, 0.62);
  for (const side of [-1, 1]) {
    // Beim Hoppeln legen sich die Ohren nach hinten.
    const back = pose.graze + Math.max(0, stretch) * 1.6;
    figure.tube([[3.1, side * 0.9, head + 1.5], [2.4 - back * 0.6, side * 1.4, head + 4.2], [1.7 - back * 1.4, side * 1.7, head + 6.8 - back * 0.8]], [0.8, 1, 0.3], coat, 0.4, { part: `ohr${side}`, mat: 'fur', ink: 0.3 });
    figure.tube([[3.2, side * 1, head + 2.4], [2.7 - back * 0.6, side * 1.5, head + 4.2], [2.1 - back * 1.2, side * 1.7, head + 5.8 - back * 0.6]], [0.3, 0.52, 0.14], '#eeb0a6', 0.9, { part: `ohr${side}i`, ink: 0 });
  }
}

const PAINT: Record<AnimalKind, (figure: Figure, ctx: Surface['ctx'], pose: Pose) => void> = { deer, boar, rabbit };

export const paintAnimalSheet = (kind: AnimalKind, later?: Steps, part?: Part): HTMLCanvasElement =>
  paintCells(ANIMAL_CELL, ANIMAL_COLUMNS, later, part, (ctx, row, column) => {
    const figure = new Figure(ctx, row);
    PAINT[kind](figure, ctx, poseOf(column));
    figure.paint();
  });
