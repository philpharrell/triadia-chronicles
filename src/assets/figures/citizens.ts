import type { NationId, ProfessionId } from '../../core/contracts';
import { NATIONS } from '../../data/nations';
import { mix } from '../kit/color';
import type { Surface } from '../kit/surface';
import { createCanvas, createSurface, dab, finish, line, poly } from '../kit/surface';
import { DIRECTIONS, Figure } from './skeleton';
import type { Outfit, Tool } from './outfits';
import { OUTFITS } from './outfits';

export const CITIZEN_CELL = { width: 34, height: 44, foot: 7, scale: 3 } as const;
export const CITIZEN_CLIPS = { idle: { from: 0, count: 2 }, walk: { from: 2, count: 8 }, work: { from: 10, count: 4 } } as const;
export const CITIZEN_COLUMNS = 14;

interface Build { hip: number; leg: number; belly: number; chest: number; shoulder: number; head: number; headZ: number }

const BUILD: Record<NationId, Build> = {
  azurier: { hip: 5.4, leg: 1.75, belly: 4.7, chest: 3.7, shoulder: 12.6, head: 5, headZ: 18.4 },
  sylvaris: { hip: 8.2, leg: 1.35, belly: 2.9, chest: 2.8, shoulder: 16.2, head: 4.2, headZ: 21.8 },
  khitari: { hip: 7.2, leg: 1.1, belly: 3.4, chest: 3, shoulder: 13.8, head: 4.3, headZ: 19.6 },
};

interface Pose { swing: number; bob: number; arm: number; lift: number }

function poseOf(column: number): Pose {
  const { idle, walk, work } = CITIZEN_CLIPS;
  if (column < walk.from) return { swing: 0, bob: (column - idle.from) * 0.5, arm: 0.15, lift: 0 };
  if (column < work.from) {
    const phase = ((column - walk.from) / walk.count) * Math.PI * 2;
    return { swing: Math.sin(phase), bob: Math.abs(Math.cos(phase)) * 1.1, arm: Math.sin(phase), lift: Math.cos(phase) };
  }
  const swing = [1.5, 2.2, 0.6, 0.1][column - work.from] ?? 0;
  return { swing: 0.35, bob: swing > 1 ? 0.7 : 0, arm: -swing, lift: 0 };
}

function drawTool(figure: Figure, paint: Surface['ctx'], tool: Tool, hand: readonly [number, number, number], raise: number, trim: string): void {
  const [f, s, z] = hand;
  const tilt = 0.5 + raise * 2.6;
  const tip: [number, number, number] = [f + tilt * 1.6, s, z + 9 - raise * 0.6];
  const butt: [number, number, number] = [f - tilt * 0.8, s, z - 4.5];
  const shaft = (color = '#8a5a38', width = 1.3): void => figure.mark(hand, () => {
    line(paint, [figure.screen(butt), figure.screen(tip)], '#3d2622', width + 0.8);
    line(paint, [figure.screen(butt), figure.screen(tip)], color, width);
  }, 0.4);
  const head = (draw: (x: number, y: number) => void): void => figure.mark(tip, draw, 0.6);
  const steel = '#cdd6e2';
  switch (tool) {
    case 'axe':
      shaft();
      head((x, y) => { poly(paint, [[x - 0.6, y - 1.6], [x + 4.6, y - 3], [x + 4.8, y + 3], [x - 0.6, y + 1.2]], '#59606e'); poly(paint, [[x, y - 1], [x + 4, y - 2.2], [x + 4.2, y + 2], [x, y + 0.6]], steel); });
      break;
    case 'pick':
      shaft();
      head((x, y) => { line(paint, [[x - 4.6, y + 1.8], [x, y - 0.6], [x + 4.6, y + 1.8]], '#4d5464', 2.2); line(paint, [[x - 4, y + 1.3], [x, y - 0.9], [x + 4, y + 1.3]], steel, 1); });
      break;
    case 'hammer':
      shaft();
      head((x, y) => { poly(paint, [[x - 3.2, y - 1.8], [x + 3.2, y - 1.8], [x + 3.2, y + 1.6], [x - 3.2, y + 1.6]], '#4d5464'); poly(paint, [[x - 2.7, y - 1.4], [x + 2.4, y - 1.4], [x + 2.4, y + 0.4], [x - 2.7, y + 0.4]], steel); });
      break;
    case 'spear':
      shaft('#9a6a42');
      head((x, y) => { poly(paint, [[x - 1.9, y + 0.6], [x + 0.6, y - 5.4], [x + 2, y + 0.8]], '#59606e'); poly(paint, [[x - 1, y + 0.2], [x + 0.5, y - 4.2], [x + 1.2, y + 0.4]], steel); });
      break;
    case 'hoe':
      shaft();
      head((x, y) => line(paint, [[x, y], [x + 3.8, y + 1.8]], '#8a93a4', 2.2));
      break;
    case 'staff':
      shaft('#b98a4e');
      head((x, y) => { dab(paint, x, y - 1.6, 2.6, 2.6, 0, trim); dab(paint, x - 0.5, y - 2.2, 1.1, 1, 0, '#fff8d8'); });
      break;
    case 'club':
      shaft('#5c3b2c', 2);
      break;
    case 'flag':
      shaft();
      head((x, y) => poly(paint, [[x, y - 1], [x + 7, y + 0.6], [x, y + 4.4]], trim));
      break;
    case 'book':
      figure.mark(hand, (x, y) => { poly(paint, [[x - 2.8, y - 3], [x + 2.8, y - 3.6], [x + 2.8, y + 1.2], [x - 2.8, y + 1.8]], '#8a3c3c'); line(paint, [[x - 2.2, y + 1], [x + 2.2, y + 0.5]], '#fff3d8', 0.9); }, 0.5);
      break;
    case 'paper':
      figure.mark(hand, (x, y) => { poly(paint, [[x - 2, y - 3.4], [x + 2.4, y - 3.8], [x + 2.6, y + 1.6], [x - 1.8, y + 2]], '#fffaf0'); for (const o of [-2, -0.6, 0.8]) line(paint, [[x - 1, y + o], [x + 1.6, y + o - 0.2]], '#7a6a60', 0.5); }, 0.5);
      break;
    case 'mug':
      figure.mark(hand, (x, y) => { dab(paint, x, y - 0.4, 1.9, 2.2, 0, '#c9812f'); dab(paint, x, y - 2.4, 1.9, 1.1, 0, '#fff6df'); }, 0.5);
      break;
    case 'spyglass':
      figure.mark(hand, () => { line(paint, [figure.screen(hand), figure.screen([f + 6, s, z + 2])], '#5a3b20', 2.6); line(paint, [figure.screen(hand), figure.screen([f + 6, s, z + 2])], '#e3ae49', 1.5); }, 0.5);
      break;
    case 'none':
      break;
  }
}

function drawHat(figure: Figure, build: Build, z: number, { hat, hatColor, trim }: Outfit): void {
  const r = build.head;
  const top = z + r * 0.55;
  switch (hat) {
    case 'cap':
      figure.limb([-0.4, 0, top], [-1, 0, top + r * 0.42], r * 0.9, r * 0.62, hatColor, 0.6);
      figure.limb([r * 0.7, -1.4, top - 0.4], [r * 0.7, 1.4, top - 0.4], 1.1, 1.1, mix(hatColor, '#20142c', 0.25), 0.8);
      break;
    case 'pointed':
      figure.limb([0, 0, top], [-r * 1.1, 0, top + r * 1.5], r * 0.94, 0.8, hatColor, 0.6);
      figure.limb([0, r * 0.9, top - 0.2], [-2, r, top + 4.4], 0.7, 0.4, '#fff1d8', 1);
      break;
    case 'straw':
      figure.limb([0, -r * 1.15, top - 0.4], [0, r * 1.15, top - 0.4], 1.3, 1.3, hatColor, 0.5);
      figure.limb([-r * 1.1, 0, top - 0.4], [r * 1.15, 0, top - 0.4], 1.6, 1.6, hatColor, 0.6);
      figure.limb([0, 0, top], [0, 0, top + r * 0.7], r * 0.76, r * 0.56, hatColor, 1.2);
      break;
    case 'hood':
      figure.limb([-1.4, 0, z + 0.4], [-2.4, 0, top + 1], r * 1.06, r * 0.7, hatColor, -0.2);
      figure.limb([-0.8, 0, top], [-2, 0, top + 1.6], r * 0.92, r * 0.5, hatColor, 0.6);
      break;
    case 'helmet':
      figure.limb([-0.2, 0, top - 0.2], [-0.2, 0, top + r * 0.3], r * 1.02, r * 0.82, hatColor, 0.6);
      figure.ball([0, 0, top + r * 1.12], 1, trim, 1);
      break;
    case 'top':
      figure.limb([0, -r * 0.8, top], [0, r * 0.8, top], 1.2, 1.2, hatColor, 0.5);
      figure.limb([0, 0, top + 0.6], [-0.4, 0, top + r * 1.05], r * 0.68, r * 0.74, hatColor, 0.9);
      break;
    case 'band':
      figure.limb([-0.3, 0, top - 0.2], [-0.6, 0, top + 0.5], r * 0.98, r * 0.8, hatColor, 0.4);
      figure.limb([-r * 0.9, 1, top - 0.6], [-r * 1.5, 1.6, top - 3.6], 0.9, 0.5, hatColor, 0);
      break;
    case 'mitre':
      figure.limb([0, 0, top], [0, 0, top + r * 1.25], r * 0.8, r * 0.3, hatColor, 0.7);
      figure.ball([r * 0.62, 0, top + r * 0.5], 0.9, trim, 1);
      break;
  }
}

function face(figure: Figure, ctx: Surface['ctx'], nation: NationId, build: Build, z: number, skin: string): void {
  const r = build.head;
  const eye = nation === 'khitari' ? 0.62 : 0.4;
  for (const side of [-1, 1]) {
    if (figure.toward(r * 0.86, side * r * eye) < 0.05) continue;
    figure.mark([r * 0.84, side * r * eye, z + r * 0.12], (x, y) => {
      if (nation === 'khitari') {
        dab(ctx, x, y, 1.75, 2.1, side * 0.3, '#2a1420');
        dab(ctx, x, y + 0.3, 1.35, 1.6, side * 0.3, '#7a2f1c');
        dab(ctx, x - 0.5, y - 0.7, 0.6, 0.6, 0, '#ffe7a6');
        return;
      }
      dab(ctx, x, y, 1.12, 1.3, 0, '#fffaf0');
      dab(ctx, x + 0.12, y + 0.12, 0.72, 0.95, 0, nation === 'sylvaris' ? '#2c5a34' : '#2a1c34');
      dab(ctx, x - 0.2, y - 0.3, 0.28, 0.28, 0, '#ffffff');
    }, 3);
  }
  if (figure.toward(1, 0) < -0.1) return;
  if (nation === 'azurier') {
    figure.ball([r * 1.04, 0, z - r * 0.16], 1.5, mix(skin, '#ff9fae', 0.34), 2.6);
    for (const side of [-1, 1]) if (figure.toward(1, side * 0.7) > 0) figure.mark([r * 0.78, side * r * 0.62, z - r * 0.36], (x, y) => dab(ctx, x, y, 1.1, 0.7, 0, 'rgba(255,140,160,0.5)'), 2.5);
  } else if (nation === 'sylvaris') {
    figure.mark([r * 0.96, 0, z - r * 0.48], (x, y) => dab(ctx, x, y, 0.9, 0.36, 0, '#b0504a'), 3);
  } else {
    for (const side of [-1, 1]) figure.limb([r * 0.9, side * 0.9, z - r * 0.62], [r * 1.34, side * 0.4, z - r * 0.95], 0.7, 0.34, '#4a2a22', 2.6);
  }
}

function drawCitizen(ctx: Surface['ctx'], nation: NationId, outfit: Outfit, direction: number, column: number): void {
  const build = BUILD[nation];
  const skin = NATIONS[nation].colors.skin;
  const pose = poseOf(column);
  const figure = new Figure(ctx, direction);
  const up = pose.bob;
  const stride = nation === 'sylvaris' ? 3.7 : 3.1;
  const legColor = nation === 'khitari' ? '#7a4a28' : mix(outfit.trim, '#4a3850', 0.3);
  for (const side of [-1, 1]) {
    const phase = pose.swing * side;
    const lift = Math.max(0, pose.lift * side) * 1.7;
    const hip: [number, number, number] = [0, side * build.leg * 1.05, build.hip + up];
    const foot: [number, number, number] = [phase * stride, side * build.leg * 1.15, 1 + lift];
    const knee: [number, number, number] = [(hip[0] + foot[0]) / 2 + 0.7, side * build.leg * 1.15, (hip[2] + foot[2]) / 2 + 0.3];
    figure.limb(hip, knee, build.leg, build.leg * 0.92, legColor);
    figure.limb(knee, foot, build.leg * 0.92, build.leg * 0.82, legColor);
    figure.limb([foot[0] - 0.5, foot[1], foot[2]], [foot[0] + 1.5, foot[1], foot[2] - 0.1], 1.15, 1, '#4a2f2a', 0.2);
  }
  const chestZ = build.shoulder + up;
  figure.limb([0.2, 0, build.hip + 1.8 + up], [0, 0, chestZ - build.chest * 0.5], build.belly, build.chest, outfit.cloth);
  figure.limb([0.3, 0, build.hip + 1.1 + up], [0.3, 0, build.hip + 1.5 + up], build.belly * 1.02, build.belly * 0.98, outfit.trim, -0.1);
  if (nation === 'sylvaris') figure.limb([-1, 0, build.hip - 2.4 + up], [-0.4, 0, build.hip + 3 + up], 3.4, 2.7, outfit.cloth, -0.4);
  if (nation === 'khitari') {
    figure.limb([-2.6, 0, build.hip - 0.6 + up], [-1.6, 0, chestZ], 3.6, 2.9, '#8a5226', -0.8);
    for (const side of [-1, 1]) figure.limb([0.6, side * 2.6, chestZ - 4], [3 + pose.swing * side, side * 3.6, chestZ - 6.6], 0.8, 0.65, '#a8743a');
  }
  const cape = outfit.hat === 'hood' || outfit.hat === 'mitre';
  if (cape) figure.limb([-2.2 - Math.abs(pose.swing), 0, build.hip - 1.6 + up], [-1.4, 0, chestZ], 3.6, 2.4, outfit.hatColor, -1);
  const handOf = (side: number, raise: number): [number, number, number] => {
    const reach = -pose.swing * side * 2.8;
    return raise > 0.4 ? [3.2 + raise, side * (build.chest + 0.6), chestZ - 3 + raise * 3.4] : [reach + 1, side * (build.chest + 1.5), chestZ - 6.2 + Math.abs(reach) * 0.3];
  };
  for (const side of [-1, 1]) {
    const raise = side > 0 && pose.arm < 0 && column >= CITIZEN_CLIPS.work.from ? -pose.arm : 0;
    const hand = handOf(side, raise);
    const elbow: [number, number, number] = [(hand[0] - 0.6) / 2, side * (build.chest + 1.2), (hand[2] + chestZ - 1.2) / 2];
    figure.limb([0, side * build.chest * 0.86, chestZ - 1.2], elbow, 1.5, 1.3, outfit.cloth);
    figure.limb(elbow, hand, 1.2, 1.1, nation === 'khitari' ? '#a8743a' : outfit.cloth);
    figure.ball(hand, 1.25, skin, 0.1);
    if (side > 0) drawTool(figure, ctx, outfit.tool, hand, raise, outfit.trim);
  }
  const headZ = build.headZ + up * 1.1;
  if (nation === 'khitari') figure.limb([-1, 0, headZ + 0.8], [1.2, 0, headZ - 0.6], build.head, build.head * 0.82, skin);
  else figure.ball([0, 0, headZ], build.head, skin);
  if (nation === 'sylvaris') {
    const hair = mix('#b4552e', outfit.hatColor, 0.12);
    figure.limb([-1.4, 0, headZ + 0.9], [-1, 0, headZ + 1.4], build.head * 1.03, build.head * 0.9, hair, -0.3);
    figure.limb([-2.8, 0, headZ], [-3.8 - Math.abs(pose.swing) * 0.6, 0, headZ - 8.4], 2.9, 1.3, hair, -0.6);
    for (const side of [-1, 1]) figure.limb([-0.4, side * build.head * 0.86, headZ], [-1.6, side * build.head * 1.42, headZ + 1.7], 0.95, 0.3, skin, 0.4);
  }
  if (nation === 'azurier') for (const side of [-1, 1]) figure.ball([-0.4, side * build.head * 0.98, headZ - 0.4], 1.35, skin, -0.1);
  drawHat(figure, build, headZ, outfit);
  if (nation === 'khitari') {
    for (const side of [-1, 1]) {
      const tip: [number, number, number] = [3.6, side * 3.2, headZ + 9.6 + pose.bob];
      figure.limb([1.6, side * 1.4, headZ + 3], tip, 0.55, 0.32, '#5b3a1e', 1.4);
      figure.ball(tip, 0.95, '#ffcf5c', 1.5);
    }
  }
  face(figure, ctx, nation, build, headZ, skin);
  figure.paint();
}

/** Vollständiges Bilderblatt: Zeilen sind Blickrichtungen, Spalten Bewegungsphasen. */
export function paintCitizenSheet(nation: NationId, profession: ProfessionId): HTMLCanvasElement {
  const { width, height, foot, scale } = CITIZEN_CELL;
  const sheet = createCanvas(width * scale * CITIZEN_COLUMNS, height * scale * DIRECTIONS);
  for (let row = 0; row < DIRECTIONS; row += 1) {
    for (let column = 0; column < CITIZEN_COLUMNS; column += 1) {
      const cell = createSurface(width, height, width / 2, height - foot, scale);
      drawCitizen(cell.ctx, nation, OUTFITS[profession], row, column);
      finish(cell, { rim: 0.3, outline: 0.42 });
      sheet.ctx.drawImage(cell.canvas, column * width * scale, row * height * scale);
    }
  }
  return sheet.canvas;
}
