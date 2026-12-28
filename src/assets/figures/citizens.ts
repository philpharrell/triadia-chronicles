import type { NationId, ProfessionId } from '../../core/contracts';
import { NATIONS } from '../../data/nations';
import { mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { createCanvas, createSurface, finish } from '../kit/surface';
import { drawFace, drawHat } from './heads';
import type { Outfit } from './outfits';
import { OUTFITS } from './outfits';
import type { Stance } from './poses';
import { CITIZEN_COLUMNS, poseOf } from './poses';
import type { BodyPoint } from './skeleton';
import { DIRECTIONS, Figure } from './skeleton';
import { drawGear, drawTool } from './tools';

export const CITIZEN_CELL = { width: 48, height: 56, foot: 12, scale: 3 } as const;
/** Körpermaße unten gelten vor dieser Vergrößerung. */
const BODY_SCALE = 1.15;

interface Build { hip: number; leg: number; belly: number; chest: number; shoulder: number; head: number; headZ: number }

const BUILD: Record<NationId, Build> = {
  azurier: { hip: 5.2, leg: 1.8, belly: 4.8, chest: 3.8, shoulder: 12.4, head: 5.5, headZ: 18.6 },
  sylvaris: { hip: 8, leg: 1.45, belly: 3.1, chest: 2.9, shoulder: 16, head: 4.75, headZ: 22 },
  khitari: { hip: 7, leg: 1.2, belly: 3.6, chest: 3.1, shoulder: 13.6, head: 4.8, headZ: 19.8 },
};

function drawCitizen(ctx: Ctx, nation: NationId, outfit: Outfit, direction: number, column: number, stance: Stance): void {
  const build = BUILD[nation];
  const skin = NATIONS[nation].colors.skin;
  const pose = poseOf(column, outfit.motion, stance);
  const figure = new Figure(ctx, direction);
  const { lean } = pose;
  const up = pose.bob - Math.max(0, lean) * 0.32 - pose.crouch;
  const hip = build.hip + up;
  const chestF = lean * 0.6;
  const chestZ = build.shoulder + up;
  const stride = nation === 'sylvaris' ? 3.7 : 3.1;
  const legColor = nation === 'khitari' ? '#7a4a28' : mix(outfit.trim, '#4a3850', 0.3);
  for (const side of [-1, 1]) {
    const lift = Math.max(0, pose.lift * side) * 1.7;
    const top: BodyPoint = [0, side * build.leg * 1.05, hip];
    const foot: BodyPoint = [pose.swing * side * stride, side * build.leg * 1.15, 1 + lift];
    const knee: BodyPoint = [(top[0] + foot[0]) / 2 + 0.7, side * build.leg * 1.15, (top[2] + foot[2]) / 2 + 0.3];
    figure.limb(top, knee, build.leg, build.leg * 0.92, legColor);
    figure.limb(knee, foot, build.leg * 0.92, build.leg * 0.86, legColor);
    figure.limb([foot[0] - 0.5, foot[1], foot[2]], [foot[0] + 1.7, foot[1], foot[2] - 0.1], 1.3, 1.15, '#4a2f2a', 0.2);
  }
  figure.limb([0.2, 0, hip + 1.8], [chestF, 0, chestZ - build.chest * 0.5], build.belly, build.chest, outfit.cloth);
  figure.limb([0.3, 0, hip + 1.1], [0.3, 0, hip + 1.5], build.belly * 1.02, build.belly * 0.98, outfit.trim, -0.1);
  if (nation === 'sylvaris') figure.limb([-1, 0, hip - 2.4], [-0.4, 0, hip + 3], 3.5, 2.9, outfit.cloth, -0.4);
  if (nation === 'khitari') {
    figure.limb([-2.6, 0, hip - 0.6], [-1.6 + chestF, 0, chestZ], 3.7, 3, '#8a5226', -0.8);
    for (const side of [-1, 1]) figure.limb([0.6 + chestF, side * 2.6, chestZ - 4], [3 + chestF + pose.swing * side, side * 3.6, chestZ - 6.6], 0.8, 0.65, '#a8743a');
  }
  drawGear(figure, ctx, outfit.gear, outfit, { hip, chest: chestZ, belly: build.belly, width: build.chest, lean, swing: pose.swing });
  arms(figure, ctx, nation, outfit, build, pose, [chestF, chestZ], skin);

  const head: readonly [number, number] = [lean, build.headZ + up * 1.1];
  const [f, headZ] = head;
  const r = build.head;
  if (nation === 'khitari') figure.limb([f - 1, 0, headZ + 0.8], [f + 1.2, 0, headZ - 0.6], r, r * 0.84, skin);
  else figure.ball([f, 0, headZ], r, skin);
  if (nation === 'sylvaris') {
    const hair = mix('#b4552e', outfit.hatColor, 0.12);
    figure.limb([f - 1.4, 0, headZ + 0.9], [f - 1, 0, headZ + 1.4], r * 1.03, r * 0.9, hair, -0.3);
    figure.limb([f - 2.8, 0, headZ], [f - 3.8 - Math.abs(pose.swing) * 0.6, 0, headZ - 8.4], 3.1, 1.4, hair, -0.6);
    for (const side of [-1, 1]) figure.limb([f - 0.4, side * r * 0.86, headZ], [f - 1.6, side * r * 1.42, headZ + 1.7], 1, 0.3, skin, 0.4);
  }
  if (nation === 'azurier') for (const side of [-1, 1]) figure.ball([f - 0.4, side * r * 0.98, headZ - 0.4], 1.5, skin, -0.1);
  drawHat(figure, ctx, r, head, outfit);
  if (nation === 'khitari') {
    for (const side of [-1, 1]) {
      const tip: BodyPoint = [f + 3.6, side * 3.4, headZ + 9.8 + pose.bob];
      figure.limb([f + 1.6, side * 1.5, headZ + 3.4], tip, 0.6, 0.36, '#5b3a1e', 1.4);
      figure.ball(tip, 1.05, '#ffcf5c', 1.5);
    }
  }
  drawFace(figure, ctx, nation, r, head, skin, outfit.mask);
  figure.paint();
}

/** Arme mit Händen und Werkzeug, `chest` ist die Schulterhöhe samt Vorbeugen. */
function arms(figure: Figure, ctx: Ctx, nation: NationId, outfit: Outfit, build: Build, pose: ReturnType<typeof poseOf>, chest: readonly [number, number], skin: string): void {
  const [chestF, chestZ] = chest;
  const working = pose.hand !== null;
  const handOf = (side: number): BodyPoint => {
    if (pose.hand && (side > 0 || pose.both)) {
      const [forward, high] = pose.hand;
      const main: BodyPoint = [forward + chestF, pose.both ? 1.3 : build.chest + 0.4, chestZ - 1.6 + high];
      if (side > 0) return main;
      // Die zweite Hand greift weiter unten an den Stiel, ohne Werkzeug daneben auf den Boden.
      return outfit.tool === 'none' || outfit.tool === 'spyglass'
        ? [main[0], -1.9, main[2]]
        : [main[0] - Math.sin(pose.tilt) * 3.4, -0.2, main[2] - Math.cos(pose.tilt) * 3.4];
    }
    const reach = -pose.swing * side * 2.8;
    return [reach + 1 + chestF, side * (build.chest + 1.7), chestZ - 6.2 + Math.abs(reach) * 0.3];
  };
  for (const side of [-1, 1]) {
    const hand = handOf(side);
    const shoulder: BodyPoint = [chestF, side * build.chest * 0.86, chestZ - 1.2];
    const elbow: BodyPoint = [(hand[0] + chestF) / 2 - 0.4, (side * (build.chest + 1.3) + hand[1]) / 2 + side * 0.5, (hand[2] + chestZ - 1.2) / 2 - (working ? 0.5 : 0)];
    figure.limb(shoulder, elbow, 1.6, 1.4, outfit.cloth);
    figure.limb(elbow, hand, 1.3, 1.2, nation === 'khitari' ? '#a8743a' : outfit.cloth);
    figure.ball(hand, 1.45, skin, 0.5);
    if (side > 0) drawTool(figure, ctx, outfit, hand, pose.tilt, working);
  }
}

/** Noch offene Malschritte. Wer sie sammelt, darf sie auf mehrere Bilder verteilen. */
export type Steps = (() => void)[];

/** Bilderblatt: Zeilen sind Blickrichtungen, Spalten Bewegungsphasen. Mit `later` bleibt es zunächst leer. */
export function paintFigureSheet(nation: NationId, outfit: Outfit, stance: Stance = 'normal', later?: Steps): HTMLCanvasElement {
  const { width, height, foot, scale } = CITIZEN_CELL;
  const sheet = createCanvas(width * scale * CITIZEN_COLUMNS, height * scale * DIRECTIONS);
  const paintRow = (row: number): void => {
    for (let column = 0; column < CITIZEN_COLUMNS; column += 1) {
      const cell = createSurface(width, height, width / 2, height - foot, scale);
      cell.ctx.scale(BODY_SCALE, BODY_SCALE);
      drawCitizen(cell.ctx, nation, outfit, row, column, stance);
      finish(cell, { rim: 0.3, outline: 0.46 });
      sheet.ctx.drawImage(cell.canvas, column * width * scale, row * height * scale);
    }
  };
  for (let row = 0; row < DIRECTIONS; row += 1) {
    if (later) later.push(() => paintRow(row));
    else paintRow(row);
  }
  return sheet.canvas;
}

export const paintCitizenSheet = (nation: NationId, profession: ProfessionId, later?: Steps): HTMLCanvasElement =>
  paintFigureSheet(nation, OUTFITS[profession], 'normal', later);

/** Polizist auf der Jagd: rennt mit erhobenem Schlagstock. */
export const paintChaseSheet = (nation: NationId, later?: Steps): HTMLCanvasElement => paintFigureSheet(nation, OUTFITS.policeman, 'chase', later);
