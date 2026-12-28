import { unitDef } from '../../data/units';
import { createCanvas, createSurface, finish } from '../kit/surface';
import type { Ctx } from '../kit/surface';
import { blastBeetle, nectarHealer, skyDrake } from './azurierBeasts';
import type { BeastPose } from './beastKit';
import { beastPose } from './beastKit';
import type { Cell, Steps } from './citizens';
import { CITIZEN_GROW, drawCitizen, paintFigureSheet } from './citizens';
import type { Look } from './costume';
import { broodGuard, saboteurBeetle, spitter } from './khitariBeasts';
import { cannon, catapult } from './machines';
import type { Outfit } from './outfits';
import { CITIZEN_COLUMNS } from './poses';
import { DIRECTIONS, Figure } from './skeleton';
import { BULK, UNIT_GROW } from './unitSizes';

/** Soldaten brauchen Platz für Klingen und Stäbe. */
export const SOLDIER_CELL: Cell = { width: 72, height: 80, foot: 17, scale: 2.75 };
/** Kreaturen und Maschinen, in Weltpixeln der Karte gemalt. */
export const BEAST_CELL: Cell = { width: 100, height: 105, foot: 30, scale: 2.2 };

const NIGHT = { hat: 'hood', mask: '#221c2a' } as const;

/** Kleidung, Rüstung und Waffe der Soldaten. Alle übrigen Einheiten sind Kreaturen oder Maschinen. */
const SOLDIERS: Record<string, Outfit & { look: Look }> = {
  azurierArcher: { cloth: '#b5763c', trim: '#c8432f', hat: 'kettle', hatColor: '#d9a441', tool: 'bow', gear: 'quiver', motion: 'shoot', look: 2 },
  azurierSwordsman: { cloth: '#2f4f8a', trim: '#f0c452', hat: 'crested', hatColor: '#b9c5d4', tool: 'sword', gear: 'shield', motion: 'slash', armor: '#aebccc', crest: ['#2f6fb4', '#f0c452'], look: 0 },
  azurierHammerer: { cloth: '#6b3a30', trim: '#e8803c', hat: 'crested', hatColor: '#d29a3c', tool: 'maul', gear: 'none', motion: 'mine', armor: '#d29a3c', look: 1 },
  azurierSaboteur: { ...NIGHT, cloth: '#4a4f66', trim: '#e8803c', hatColor: '#343a50', tool: 'bomb', gear: 'powder', motion: 'gather', look: 0 },
  azurierMage: { cloth: '#4152b0', trim: '#f0c452', hat: 'wizard', hatColor: '#34408f', tool: 'rod', gear: 'none', motion: 'cast', robe: true, glow: '#7fe3ff', look: 2 },
  azurierMasterMage: { cloth: '#5f3490', trim: '#ffd75e', hat: 'wizard', hatColor: '#46246e', tool: 'rod', gear: 'cloak', motion: 'cast', robe: true, glow: '#ffb0f4', hair: '#f4f4f0', look: 1 },
  sylvarisCrossbow: { cloth: '#6b8f3c', trim: '#e2b93b', hat: 'cap', hatColor: '#c2553a', tool: 'crossbow', gear: 'quiver', motion: 'aim', look: 0 },
  sylvarisLongsword: { cloth: '#3f8a50', trim: '#e2b93b', hat: 'helmet', hatColor: '#3c7a46', tool: 'longsword', gear: 'cloak', motion: 'chop', armor: '#8a5a34', look: 1 },
  sylvarisSaboteur: { ...NIGHT, cloth: '#4a5a44', trim: '#c2553a', hatColor: '#34453a', tool: 'torch', gear: 'none', motion: 'slash', look: 0 },
  sylvarisAlchemist: { cloth: '#2f938a', trim: '#e2b93b', hat: 'band', hatColor: '#e2b93b', tool: 'potion', gear: 'satchel', motion: 'throw', robe: true, glow: '#7ee08a', look: 2 },
  sylvarisMasterAlchemist: { cloth: '#96345a', trim: '#ffd36b', hat: 'mitre', hatColor: '#e2b93b', tool: 'potion', gear: 'still', motion: 'throw', robe: true, glow: '#ff9ed0', look: 1 },
  khitariFireSpitter: { cloth: '#d2502c', trim: '#ffd36b', hat: 'spikes', hatColor: '#a8402a', tool: 'flame', gear: 'ember', motion: 'spit', look: 1 },
  khitariClawWarrior: { cloth: '#3f7f8c', trim: '#ffe3a6', hat: 'spikes', hatColor: '#7a4226', tool: 'claws', gear: 'none', motion: 'claw', armor: '#8a4a24', look: 0 },
  khitariBerserker: { cloth: '#b02f2a', trim: '#fff0cf', hat: 'spikes', hatColor: '#5b2f24', tool: 'axes', gear: 'none', motion: 'frenzy', armor: '#6b2f28', look: 1 },
  khitariAcolyte: { cloth: '#d0803c', trim: '#fff0cf', hat: 'hood', hatColor: '#a85a2a', tool: 'orb', gear: 'none', motion: 'cast', robe: true, glow: '#ffc34a', look: 2 },
  khitariSummoner: { cloth: '#57386e', trim: '#ffb52e', hat: 'mitre', hatColor: '#3f2852', tool: 'rod', gear: 'cloak', motion: 'cast', robe: true, glow: '#ffb52e', look: 0 },
};

type Painter = (figure: Figure, ctx: Ctx, pose: BeastPose, column: number) => void;
const BEASTS: Record<string, Painter> = {
  azurierBlastBeetle: blastBeetle, azurierSkyDrake: skyDrake, azurierNectarHealer: nectarHealer,
  sylvarisCatapult: catapult, sylvarisCannon: cannon,
  khitariSaboteurBeetle: saboteurBeetle, khitariSpitter: spitter, khitariBroodGuard: broodGuard,
};

/** Wer eine Maschine schiebt und bedient: Abstand hinter der Mitte. */
const CREW: Record<string, number> = { sylvarisCatapult: 29, sylvarisCannon: 27 };
const PUSHER: Outfit = { cloth: '#5f8f3c', trim: '#e2b93b', hat: 'band', hatColor: '#c2553a', tool: 'none', gear: 'none', motion: 'thrust' };

/** Für jede Einheit aus src/data/units.ts muss hier eine Figur stehen. */
export const UNIT_FIGURES: readonly string[] = [...Object.keys(SOLDIERS), ...Object.keys(BEASTS)];

const unitCell = (unitId: string): Cell => (unitId in BEASTS ? BEAST_CELL : SOLDIER_CELL);

/** Aufteilung eines Einheitenbogens. `width` ist die Bildbreite eines eigenen PNGs, sonst gilt die gemalte Größe. */
export function unitLayout(unitId: string, width?: number): { columns: number; rows: number; scale: number; anchor: readonly [number, number] } {
  const cell = unitCell(unitId);
  const pixels = width === undefined ? cell.scale : width / CITIZEN_COLUMNS / cell.width;
  return { columns: CITIZEN_COLUMNS, rows: DIRECTIONS, scale: unitId in BEASTS ? pixels : pixels / (CITIZEN_GROW * UNIT_GROW), anchor: [0.5, 1 - cell.foot / cell.height] };
}

/** Bogen einer Einheit in derselben Aufteilung wie bei Bürgern: stehen, gehen, kämpfen. */
export function paintUnitSheet(unitId: string, later?: Steps): HTMLCanvasElement {
  const soldier = SOLDIERS[unitId];
  if (soldier) return paintFigureSheet(unitDef(unitId).nation, soldier, soldier.look, 'normal', later, SOLDIER_CELL, BULK[unitId] ?? 1);
  const beast = BEASTS[unitId];
  if (!beast) throw new Error(`Für die Einheit ${unitId} fehlt eine Figur.`);
  const { width, height, foot, scale } = BEAST_CELL;
  const sheet = createCanvas(width * scale * CITIZEN_COLUMNS, height * scale * DIRECTIONS);
  const paintRow = (row: number): void => {
    for (let column = 0; column < CITIZEN_COLUMNS; column += 1) {
      const cell = createSurface(width, height, width / 2, height - foot, scale);
      const figure = new Figure(cell.ctx, row);
      const behind = CREW[unitId];
      // Vom Betrachter weg steht die Bedienung vor der Maschine, sonst dahinter.
      const crew = (): void => {
        if (behind === undefined) return;
        const [x, y] = figure.screen([-behind, 0, 0]);
        cell.ctx.save();
        cell.ctx.translate(x, y);
        cell.ctx.scale(1.16, 1.16);
        drawCitizen(cell.ctx, 'sylvaris', PUSHER, 0, row, column, 'normal');
        cell.ctx.restore();
      };
      if (figure.toward(-1, 0) <= 0) crew();
      beast(figure, cell.ctx, beastPose(column), column);
      figure.paint();
      if (figure.toward(-1, 0) > 0) crew();
      finish(cell, { rim: 0.34, outline: 0.46 });
      sheet.ctx.drawImage(cell.canvas, column * width * scale, row * height * scale);
    }
  };
  for (let row = 0; row < DIRECTIONS; row += 1) {
    if (later) later.push(() => paintRow(row));
    else paintRow(row);
  }
  return sheet.canvas;
}
