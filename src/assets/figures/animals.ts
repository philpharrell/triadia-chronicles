import type { AnimalKind } from '../../core/contracts';
import { createCanvas, createSurface, dab, finish, line } from '../kit/surface';
import type { Surface } from '../kit/surface';
import { DIRECTIONS, Figure } from './skeleton';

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
    figure.limb([f, s * side * 0.9, top], knee, r * 1.5, r, color, -0.2);
    figure.limb(knee, foot, r, r * 0.76, color, -0.2);
    figure.ball(foot, r * 0.95, hoof, -0.1);
  }
}

function eyes(figure: Figure, ctx: Surface['ctx'], f: number, s: number, z: number, r: number): void {
  for (const side of [-1, 1]) {
    if (figure.toward(0.35, side) < -0.05) continue;
    figure.mark([f, side * s, z], (x, y) => { dab(ctx, x, y, r, r * 1.1, 0, '#1f1220'); dab(ctx, x - r * 0.3, y - r * 0.35, r * 0.36, r * 0.36, 0, '#fff'); }, 2.4);
  }
}

function deer(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#b9743f';
  const z = 13.6 + pose.bob * 0.9;
  legs(figure, pose, 5.2, -5.4, 2.1, 10.6, 1.05, '#9a5c33', '#3a2428', 3.6);
  figure.limb([-5.4, 0, z], [4.8, 0, z + 0.5], 4.1, 3.9, coat);
  figure.limb([-4, 0, z - 1.7], [3.6, 0, z - 1.6], 2.9, 2.8, '#d9a873', 0.2);
  figure.limb([-8.6, 0, z + 1.2], [-9.8, 0, z + 2.8], 1.5, 0.9, '#fff3df', 0.2);
  const g = pose.graze;
  const neck: [number, number, number] = [6.2, 0, z + 1.8];
  const head: [number, number, number] = [9.8 + g * 1.6, 0, z + 7.3 - g * 15.5];
  figure.limb(neck, head, 2.8, 1.9, coat, 0.2);
  figure.limb(head, [head[0] + 4 - g * 1.4, 0, head[2] - 1.3 - g * 2], 2.3, 1.3, coat, 0.6);
  figure.ball([head[0] + 4.7 - g * 1.6, 0, head[2] - 1.4 - g * 2.3], 0.9, '#2d1a22', 1);
  eyes(figure, ctx, head[0] + 1, 1.9, head[2] + 0.5, 0.75);
  for (const side of [-1, 1]) {
    figure.limb([head[0] - 1, side * 1.5, head[2] + 1.5], [head[0] - 2.2, side * 4.4, head[2] + 3], 1, 0.5, '#c98a55', 0.7);
    const antler = [[0, 1.1, 1.6], [-1.4, 3.6, 4], [0.6, 5.4, 5.8]] as const;
    figure.mark([head[0], side * 2, head[2] + 4], () => {
      const point = ([f, s, up]: readonly [number, number, number]): readonly [number, number] => figure.screen([head[0] + f, side * s, head[2] + up]);
      const paths = [antler.map(point), [point([-1.4, 3.6, 4]), point([-3.6, 4.8, 5.4])], [point([-0.8, 2.4, 2.8]), point([1.8, 3, 4.4])]];
      for (const path of paths) line(ctx, path, '#4d3226', 1.8);
      for (const path of paths) line(ctx, path, '#e3c79a', 0.95);
    }, 0.8);
  }
  for (const [f, s, up] of [[-4, 2.9, 2], [-1.4, 3.2, 1.8], [1.4, 3.1, 2.2], [-2.8, 1.6, 3.4], [0.4, 1.7, 3.5]] as const) {
    for (const side of [-1, 1]) {
      if (figure.toward(0, side) < -0.3) continue;
      figure.mark([f, side * s, z + up], (x, y) => dab(ctx, x, y, 0.62, 0.5, 0, 'rgba(255,240,214,0.85)'), 3);
    }
  }
}

function boar(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#6d5148';
  const z = 7.8 + pose.bob * 0.7;
  legs(figure, pose, 4.4, -4.6, 2.3, 5.4, 1.15, '#4a3636', '#241820', 2.6);
  figure.limb([-4.8, 0, z], [3.8, 0, z + 0.9], 4.5, 5, coat);
  figure.limb([-4.4, 0, z + 3.9], [4.8, 0, z + 5.2], 1.1, 1.4, '#3c2a30', 0.6);
  const drop = pose.graze * 2.8;
  figure.limb([6, 0, z + 0.4 - drop * 0.4], [9.8, 0, z - 1.3 - drop], 3.8, 2.4, coat, 0.5);
  figure.limb([10.6, 0, z - 1.8 - drop], [12.8, 0, z - 2.4 - drop], 1.8, 1.6, '#b07a72', 0.9);
  eyes(figure, ctx, 8.4, 2.5, z + 0.8 - drop * 0.7, 0.62);
  for (const side of [-1, 1]) {
    figure.limb([6, side * 2.3, z + 3.4 - drop * 0.4], [5.4, side * 3.2, z + 6.6 - drop * 0.4], 1.3, 0.5, '#543d3c', 0.8);
    figure.limb([11, side * 1.7, z - 2.6 - drop], [12.2, side * 2.4, z + 0.2 - drop], 0.6, 0.26, '#fff4dc', 1.2);
  }
  figure.limb([-8.8, 0, z + 1.4], [-10.8, 0.8, z - 0.6], 0.6, 0.4, '#3c2a30');
}

function rabbit(figure: Figure, ctx: Surface['ctx'], pose: Pose): void {
  const coat = '#c9a88a';
  const hop = pose.moving ? Math.max(0, Math.sin(pose.phase)) * 4.4 : 0;
  const stretch = pose.moving ? Math.cos(pose.phase) : 0;
  const z = 3.6 + hop;
  for (const side of [-1, 1]) {
    figure.limb([-2.4, side * 1.6, z - 0.4], [-2.2 - stretch * 2.4, side * 1.8, 0.8 + hop * 0.8], 1.7, 0.8, '#b8957a');
    figure.limb([2.2, side * 1.1, z - 0.6], [2.8 + stretch * 1.8, side * 1.2, 0.7 + hop * 0.7], 0.95, 0.62, '#b8957a');
  }
  figure.limb([-2.2, 0, z + 0.5], [2, 0, z + 0.3], 3, 2.3, coat);
  figure.ball([-5, 0, z + 0.9], 1.5, '#fffaf0', 0.2);
  const head = z + 3.2 - pose.graze * 2.8;
  figure.ball([3.9, 0, head], 2.2, coat, 0.4);
  figure.ball([5.7, 0, head - 0.5], 0.55, '#d98a8a', 1.2);
  eyes(figure, ctx, 4.7, 1.6, head + 0.5, 0.58);
  for (const side of [-1, 1]) {
    figure.limb([3.1, side * 0.9, head + 1.7], [1.9 - pose.graze, side * 1.5, head + 6.6], 0.95, 0.66, coat, 0.6);
    figure.limb([3.3, side * 0.95, head + 2.4], [2.3 - pose.graze, side * 1.5, head + 5.8], 0.4, 0.3, '#eeb8ac', 1);
  }
}

const PAINT: Record<AnimalKind, (figure: Figure, ctx: Surface['ctx'], pose: Pose) => void> = { deer, boar, rabbit };

export function paintAnimalSheet(kind: AnimalKind): HTMLCanvasElement {
  const { width, height, foot, scale } = ANIMAL_CELL;
  const sheet = createCanvas(width * scale * ANIMAL_COLUMNS, height * scale * DIRECTIONS);
  for (let row = 0; row < DIRECTIONS; row += 1) {
    for (let column = 0; column < ANIMAL_COLUMNS; column += 1) {
      const cell = createSurface(width, height, width / 2, height - foot, scale);
      const figure = new Figure(cell.ctx, row);
      PAINT[kind](figure, cell.ctx, poseOf(column));
      figure.paint();
      finish(cell, { rim: 0.28, outline: 0.4 });
      sheet.ctx.drawImage(cell.canvas, column * width * scale, row * height * scale);
    }
  }
  return sheet.canvas;
}
