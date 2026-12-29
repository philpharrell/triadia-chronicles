import type { NationId } from '../../core/contracts';
import type { Part, Steps } from './citizens';
import { paintFigureSheet } from './citizens';
import { CRIMINAL } from './outfits';

/** Bogen wie bei Bürgern, geduckt schleichend, die Arbeitsspalten zeigen das Aufhebeln. */
export const paintCriminalSheet = (nation: NationId, later?: Steps, part?: Part): HTMLCanvasElement => paintFigureSheet(nation, CRIMINAL, 0, 'sneak', later, part);
