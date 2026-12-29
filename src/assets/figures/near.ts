import type { AnimalKind, NationId, ProfessionId } from '../../core/contracts';
import type { SpriteArt, SpriteKey } from '../spriteRegistry';
import { ANIMAL_CELL, ANIMAL_CLIPS, paintAnimalSheet } from './animals';
import type { Part, Steps } from './citizens';
import { CITIZEN_CELL, CITIZEN_GROW, paintChaseSheet, paintCitizenSheet } from './citizens';
import type { Look } from './costume';
import { paintCriminalSheet } from './criminals';
import { CITIZEN_CLIPS } from './poses';
import { BEAST_CELL, paintUnitSheet, unitCell, unitLayout } from './units';

/** Texturpixel je Weltpixel der feinen Fassung. */
const CITIZEN_SCALE = 6;
const SOLDIER_SCALE = 5;
/** Die breiten Felder der Kreaturen bleiben so unter 4096 Pixeln je Streifen. */
const BEAST_SCALE = 4;
const ANIMAL_SCALE = 6;

/** Schlüssel des feinen Streifens zu einem Bogen: eine Blickrichtung, eine Bewegung. */
export const nearKey = (key: SpriteKey, row: number, clip: string): SpriteKey => {
  const [group = '', nation = '', name = ''] = key.split('/');
  return `near/${name ? nation : 'wild'}/${group}:${name || nation}:${row}:${clip}`;
};

/** Malt einen feinen Streifen. */
export function paintNear(nation: string, detail: string, later?: Steps): SpriteArt {
  const [group, name = '', row, clip = 'idle'] = detail.split(':');
  const people = nation as NationId;
  const { from, count } = (group === 'animal' ? ANIMAL_CLIPS : CITIZEN_CLIPS)[clip as 'idle' | 'walk'];
  const part = (scale: number): Part => ({ row: Number(row), from, count, scale });
  const strip = (image: HTMLCanvasElement, scale: number, anchor: readonly [number, number]): SpriteArt => ({ image, columns: count, rows: 1, scale, anchor, emitters: [], crops: [] });
  if (group === 'animal') return strip(paintAnimalSheet(name as AnimalKind, later, part(ANIMAL_SCALE)), ANIMAL_SCALE, [0.5, 1 - ANIMAL_CELL.foot / ANIMAL_CELL.height]);
  if (group === 'unit') {
    const { scale, anchor } = unitLayout(name);
    const cell = unitCell(name);
    const fine = cell === BEAST_CELL ? BEAST_SCALE : SOLDIER_SCALE;
    return strip(paintUnitSheet(name, later, part(fine)), (scale * fine) / cell.scale, anchor);
  }
  const [profession, look = 0] = name.split('-');
  const near = part(CITIZEN_SCALE);
  const image = group === 'chase' ? paintChaseSheet(people, later, near)
    : group === 'criminal' ? paintCriminalSheet(people, later, near)
      : paintCitizenSheet(people, profession as ProfessionId, Number(look) as Look, later, near);
  return strip(image, CITIZEN_SCALE / CITIZEN_GROW, [0.5, 1 - CITIZEN_CELL.foot / CITIZEN_CELL.height]);
}
