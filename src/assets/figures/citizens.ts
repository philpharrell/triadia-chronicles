import type { NationId, ProfessionId } from '../../core/contracts';
import type { Ctx } from '../kit/surface';
import { createCanvas, createSurface } from '../kit/surface';
import { drawArmor } from './armor';
import { AZURIER } from './azurier';
import { BODY_SCALE, BUILD } from './bodies';
import { drawGear } from './gear';
import type { Look } from './costume';
import { costumeOf } from './costume';
import { KHITARI } from './khitari';
import { arms, legs } from './limbs';
import type { Outfit } from './outfits';
import { outfitOf } from './outfits';
import type { Stance } from './poses';
import { CITIZEN_CLIPS, CITIZEN_COLUMNS, poseOf } from './poses';
import type { Anatomy, Rig } from './rig';
import { DIRECTIONS, Figure } from './skeleton';
import { SYLVARIS } from './sylvaris';

export const CITIZEN_CELL = { width: 48, height: 56, foot: 12, scale: 2.5 } as const;
/** Einzelbild eines Bogens in Weltpixeln, `foot` ist der Abstand der Füße vom unteren Rand. */
export interface Cell { width: number; height: number; foot: number; scale: number }
/** Auf der Karte stehen alle Bürger um diesen Faktor größer da als im Bogen, damit Volk, Beruf und Last gut zu lesen sind. */
export const CITIZEN_GROW = 1.18;

const ANATOMY: Record<NationId, Anatomy> = { azurier: AZURIER, sylvaris: SYLVARIS, khitari: KHITARI };

/** Ruhebilder, in denen die Figur blinzelt oder zur Seite schaut. */
const BLINK = 2;
const GLANCE = 3;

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
  const figure = new Figure(ctx, direction);
  // Beim Umsehen dreht sich der Kopf, beim Gehen wiegt er kaum merklich mit.
  const turn = column === GLANCE ? -0.5 : walking ? Math.sin(((column - CITIZEN_CLIPS.walk.from) / CITIZEN_CLIPS.walk.count) * Math.PI * 2) * 0.05 : 0;
  const rig: Rig = {
    figure, skull: figure.shifted(lean, turn), blink: column === BLINK, ctx, build, outfit, costume: costumeOf(nation, outfit, look), look, pose,
    hip: build.hip + up, chest: [lean * 0.6, build.shoulder + up], head: [lean, build.headZ + up * 1.1],
    flutter: walking ? (column % 2 === 0 ? 1 : -0.7) : column === 1 ? 0.3 : 0,
  };
  legs(rig, nation, crouch);
  ANATOMY[nation].torso(rig);
  drawArmor(rig);
  drawGear(figure, ctx, outfit.gear, outfit, { hip: rig.hip, chest: rig.chest[1], belly: build.belly, width: build.chest, lean, swing: pose.swing });
  arms(rig, nation, build.shoulder + up + crouch);
  ANATOMY[nation].head(rig);
  figure.paint();
}

/** Noch offene Malschritte. Wer sie sammelt, darf sie auf mehrere Bilder verteilen. */
export type Steps = (() => void)[];
/** Ausschnitt eines Bogens in eigener Schärfe: eine Blickrichtung und ein paar Spalten. */
export interface Part { row: number; from: number; count: number; scale: number }

/** Füllt einen Bogen Feld für Feld. Mit `later` bleibt er zunächst leer und jedes Feld ist ein eigener Schritt. */
export function paintCells({ width, height, foot, scale }: Cell, columns: number, later: Steps | undefined, part: Part | undefined, draw: (ctx: Ctx, row: number, column: number) => void): HTMLCanvasElement {
  const { row: top, from, count, scale: sharp } = part ?? { row: 0, from: 0, count: columns, scale };
  const rows = part ? 1 : DIRECTIONS;
  const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
  const sheet = createCanvas(w * count, h * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const step = (): void => {
        const cell = createSurface(width, height, width / 2, height - foot, sharp, true);
        draw(cell.ctx, top + row, from + column);
        sheet.ctx.drawImage(cell.canvas, column * w, row * h);
      };
      if (later) later.push(step);
      else step();
    }
  }
  return sheet.canvas;
}

/** Bilderblatt: Zeilen sind Blickrichtungen, Spalten Bewegungsphasen. */
export function paintFigureSheet(
  nation: NationId, outfit: Outfit, look: Look = 0, stance: Stance = 'normal', later?: Steps, part?: Part, frame: Cell = CITIZEN_CELL, bulk = 1,
): HTMLCanvasElement {
  return paintCells(frame, CITIZEN_COLUMNS, later, part, (ctx, row, column) => {
    ctx.scale(BODY_SCALE * bulk, BODY_SCALE * bulk);
    drawCitizen(ctx, nation, outfit, look, row, column, stance);
  });
}

export const paintCitizenSheet = (nation: NationId, profession: ProfessionId, look: Look, later?: Steps, part?: Part): HTMLCanvasElement =>
  paintFigureSheet(nation, outfitOf(nation, profession), look, 'normal', later, part);

/** Polizist auf der Jagd: rennt mit erhobenem Schlagstock. */
export const paintChaseSheet = (nation: NationId, later?: Steps, part?: Part): HTMLCanvasElement => paintFigureSheet(nation, outfitOf(nation, 'policeman'), 0, 'chase', later, part);
