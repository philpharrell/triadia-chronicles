import type { NationId, ProfessionId } from '../../core/contracts';
import type { Ctx } from '../kit/surface';
import { createCanvas, createSurface, finish } from '../kit/surface';
import { drawArmor } from './armor';
import { AZURIER } from './azurier';
import { BODY_SCALE, BUILD } from './bodies';
import { drawGear } from './gear';
import type { Look } from './costume';
import { costumeOf } from './costume';
import { KHITARI } from './khitari';
import type { Outfit } from './outfits';
import { outfitOf } from './outfits';
import type { Stance } from './poses';
import { CITIZEN_CLIPS, CITIZEN_COLUMNS, poseOf } from './poses';
import type { Anatomy, Rig } from './rig';
import type { BodyPoint } from './skeleton';
import { DIRECTIONS, Figure } from './skeleton';
import { SYLVARIS } from './sylvaris';
import { drawTool } from './tools';

export const CITIZEN_CELL = { width: 48, height: 56, foot: 12, scale: 3 } as const;
/** Einzelbild eines Bogens in Weltpixeln, `foot` ist der Abstand der Füße vom unteren Rand. */
export interface Cell { width: number; height: number; foot: number; scale: number }
/** Auf der Karte stehen alle Bürger um diesen Faktor größer da als im Bogen, damit Volk, Beruf und Last gut zu lesen sind. */
export const CITIZEN_GROW = 1.18;

const ANATOMY: Record<NationId, Anatomy> = { azurier: AZURIER, sylvaris: SYLVARIS, khitari: KHITARI };

export function drawCitizen(ctx: Ctx, nation: NationId, outfit: Outfit, look: Look, direction: number, column: number, stance: Stance): void {
  const build = BUILD[nation];
  const planned = poseOf(column, outfit.motion, stance);
  // Mit dem Speer verfolgt man niemanden über Kopf, sondern mit gesenkter Spitze.
  const pose = stance === 'chase' && outfit.tool === 'spear' && planned.hand ? { ...planned, hand: [2, -3.4] as const, tilt: 1.22 } : planned;
  const lean = pose.lean * build.bend;
  // Wer mit langen Beinen weit nach unten greift, geht dafür in die Knie.
  const stoop = pose.hand ? Math.max(0, -pose.hand[1] * build.low - build.arm - 1.2) : 0;
  const crouch = Math.min(build.hip * 0.45, pose.crouch + stoop);
  const up = pose.bob - Math.max(0, lean) * 0.32 - crouch;
  const walking = column >= CITIZEN_CLIPS.walk.from && column < CITIZEN_CLIPS.work.from;
  const rig: Rig = {
    figure: new Figure(ctx, direction), ctx, build, outfit, costume: costumeOf(nation, outfit, look), look, pose,
    hip: build.hip + up, chest: [lean * 0.6, build.shoulder + up], head: [lean, build.headZ + up * 1.1],
    flutter: walking ? (column % 2 === 0 ? 1 : -0.7) : column % 2 === 0 ? 0 : 0.3,
  };
  legs(rig, crouch);
  ANATOMY[nation].torso(rig);
  drawArmor(rig);
  drawGear(rig.figure, ctx, outfit.gear, outfit, { hip: rig.hip, chest: rig.chest[1], belly: build.belly, width: build.chest, lean, swing: pose.swing });
  arms(rig, build.shoulder + up + crouch);
  ANATOMY[nation].head(rig);
  rig.figure.paint();
}

/** Beine mit Stiefeln, die Sohlen stehen auf dem Boden. */
function legs({ figure, build, costume, pose, hip }: Rig, crouch: number): void {
  const { leg, foot: sole, stride, boot } = build;
  for (const side of [-1, 1]) {
    const lift = Math.max(0, pose.lift * side) * 1.7;
    const top: BodyPoint = [0, side * leg * 1.05, hip];
    const foot: BodyPoint = [pose.swing * side * stride, side * leg * 1.15, sole * 0.75 + lift];
    const knee: BodyPoint = [(top[0] + foot[0]) / 2 + 0.7 + crouch * 0.8, side * leg * 1.15, (top[2] + foot[2]) / 2 + 0.3];
    figure.limb(top, knee, leg, leg * 0.92, costume.thigh);
    figure.limb(knee, foot, leg * 0.96, leg * 0.86, costume.shin);
    if (boot > 0) {
      const cuff: BodyPoint = [foot[0] + (knee[0] - foot[0]) * boot, foot[1], foot[2] + (knee[2] - foot[2]) * boot];
      figure.limb(cuff, foot, leg * 1.16, leg * 0.96, costume.shoe, 0.1);
    }
    figure.limb([foot[0] - 0.5, foot[1], foot[2]], [foot[0] + sole * 1.3, foot[1], foot[2] - 0.1], sole, sole * 0.88, costume.shoe, 0.2);
  }
}

/** Waffen, die es für jede Hand gibt. */
const PAIRED = new Set(['claws', 'axes']);

/** Arme mit Händen und Werkzeug. `standing` ist die Schulterhöhe ohne Kniebeuge, von ihr aus greifen die Hände nach unten. */
function arms({ figure, ctx, outfit, build, costume, pose, chest: [chestF, chestZ] }: Rig, standing: number): void {
  const working = pose.hand !== null;
  const handOf = (side: number): BodyPoint => {
    if (pose.other && side < 0) return [pose.other[0] + chestF, -build.chest - 0.4, chestZ - 1.6 + pose.other[1] * build.high];
    if (pose.hand && (side > 0 || pose.both)) {
      const [forward, high] = pose.hand;
      const z = high < 0 ? Math.max(1.6, standing - 1.6 + high * build.low) : chestZ - 1.6 + high * build.high;
      const main: BodyPoint = [forward + chestF, pose.both && outfit.tool !== 'bow' ? 1.3 : build.chest + 0.4, z];
      if (side > 0) return main;
      // Am Bogen zieht die zweite Hand die Sehne zur Wange.
      if (outfit.tool === 'bow') return [main[0] - 2 - pose.tilt * 5.6, -0.6, main[2] + 0.6];
      // Die zweite Hand greift weiter unten an den Stiel, ohne Werkzeug daneben auf den Boden.
      return outfit.tool === 'none' || outfit.tool === 'spyglass'
        ? [main[0], -1.9, main[2]]
        : [main[0] - Math.sin(pose.tilt) * 3.4, -0.2, main[2] - Math.cos(pose.tilt) * 3.4];
    }
    const reach = -pose.swing * side * (build.arm * 0.45);
    return [reach + 1 + chestF, side * (build.chest + 1.2 + build.armWidth * 0.5), chestZ - build.arm + Math.abs(reach) * 0.3];
  };
  const { armWidth } = build;
  for (const side of [-1, 1]) {
    const hand = handOf(side);
    const shoulder: BodyPoint = [chestF, side * build.chest * 0.9, chestZ - 1.2];
    const elbow: BodyPoint = [
      (hand[0] + chestF) / 2 - 0.5, (side * (build.chest + 1.3) + hand[1]) / 2 + side * 0.5, (hand[2] + chestZ - 1.2) / 2 - (working ? 0.5 : 0),
    ];
    figure.limb(shoulder, elbow, armWidth * 1.1, armWidth * 0.96, costume.upperArm);
    figure.limb(elbow, hand, armWidth * 0.96, armWidth * 0.88, costume.forearm);
    figure.ball(hand, build.hand, costume.skin, 0.5);
    if (side > 0) drawTool(figure, ctx, outfit, hand, pose.tilt, working);
    else if (PAIRED.has(outfit.tool)) drawTool(figure, ctx, outfit, hand, pose.other?.[2] ?? pose.tilt, working, side);
  }
}

/** Noch offene Malschritte. Wer sie sammelt, darf sie auf mehrere Bilder verteilen. */
export type Steps = (() => void)[];

/** Bilderblatt: Zeilen sind Blickrichtungen, Spalten Bewegungsphasen. Mit `later` bleibt es zunächst leer. */
export function paintFigureSheet(
  nation: NationId, outfit: Outfit, look: Look = 0, stance: Stance = 'normal', later?: Steps, frame: Cell = CITIZEN_CELL, bulk = 1,
): HTMLCanvasElement {
  const { width, height, foot, scale } = frame;
  const sheet = createCanvas(width * scale * CITIZEN_COLUMNS, height * scale * DIRECTIONS);
  const paintRow = (row: number): void => {
    for (let column = 0; column < CITIZEN_COLUMNS; column += 1) {
      const cell = createSurface(width, height, width / 2, height - foot, scale);
      cell.ctx.scale(BODY_SCALE * bulk, BODY_SCALE * bulk);
      drawCitizen(cell.ctx, nation, outfit, look, row, column, stance);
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

export const paintCitizenSheet = (nation: NationId, profession: ProfessionId, look: Look, later?: Steps): HTMLCanvasElement =>
  paintFigureSheet(nation, outfitOf(nation, profession), look, 'normal', later);

/** Polizist auf der Jagd: rennt mit erhobenem Schlagstock. */
export const paintChaseSheet = (nation: NationId, later?: Steps): HTMLCanvasElement => paintFigureSheet(nation, outfitOf(nation, 'policeman'), 0, 'chase', later);
