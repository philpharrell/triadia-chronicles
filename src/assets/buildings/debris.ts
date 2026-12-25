import type { NationId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, jitter, lit, mix } from '../kit/color';
import { project } from '../kit/iso3d';
import { box } from '../kit/props';
import type { Surface } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import { boulder } from '../nature/nodes';
import { AZ } from './azurierKit';
import { horn, KH } from './khitariKit';
import { paintLayers } from './paintBuilding';
import { SY } from './sylvarisKit';

/** Füllstand eines Schutthaufens, 3 ist der volle. */
export type RubbleLevel = 1 | 2 | 3;
export type PileCount = 1 | 2 | 3 | 4 | 5 | 6;

/** Zerbrochener Balken mit hellem, splittrigem Ende. */
function brokenBeam(b: Brush, x0: number, y0: number, x1: number, y1: number, color: string, width: number): void {
  line(b.ctx, [[x0, y0], [x1, y1]], css(mix(color, '#23162a', 0.6)), width + 1.4);
  line(b.ctx, [[x0, y0 - 0.4], [x1, y1 - 0.4]], css(lit(color, 0.62)), width);
  line(b.ctx, [[x0, y0 - width * 0.35], [x1, y1 - width * 0.35]], css(lit(color, 0.92)), width * 0.3);
  dab(b.ctx, x1, y1 - 0.3, width * 0.42, width * 0.6, 0.3, '#ecc88f');
}

/** Dachschindel oder Wachsplatte, flach auf dem Haufen. */
function shard(b: Brush, x: number, y: number, r: number, turn: number, color: string): void {
  const at = (k: number, w: number, h: number): [number, number] => {
    const a = turn + k;
    return [x + Math.cos(a) * r * w, y + Math.sin(a) * r * 0.62 * h];
  };
  const outline = [at(0, 1.15, 1), at(1.2, 1, 1.05), at(2.4, 0.95, 1), at(3.5, 1.1, 0.9), at(4.9, 0.9, 1.1)];
  poly(b.ctx, outline.map(([px, py]) => [px + 0.4, py + 0.9] as const), css(mix(color, '#24162c', 0.55)));
  poly(b.ctx, outline, css(lit(jitter(color, 0.12, b.rng), 0.74)));
}

interface Debris {
  dust: string;
  /** Vom hinteren zum vorderen Stück, jedes mit der Stufe, ab der es zu sehen ist. */
  pieces: readonly (readonly [RubbleLevel, (b: Brush) => void])[];
}

const stone = (x: number, y: number, r: number, tall: number, color: string) => (b: Brush): void => boulder(b.ctx, x, y, r, tall, color, b.rng);
/** Behauener Quader mit ausgeschlagener Ecke. */
const block = (x: number, y: number, z: number, w: number, color: string) => (b: Brush): void => {
  box(b, { x, y, w, d: w * 0.66, z, h: w * 22 }, color, 'plain', 1, 1);
  const [px, py] = project([x + w / 2, y + w * 0.33, z + w * 22]);
  poly(b.ctx, [[px - 4, py - 1.6], [px + 0.4, py + 0.4], [px + 3.6, py - 1.8], [px + 1.4, py + 3.4], [px - 1.8, py + 2.4]], css(lit(color, 0.36)));
  poly(b.ctx, [[px - 3.2, py - 1.4], [px + 0.2, py + 0.2], [px + 0.2, py + 2], [px - 1.4, py + 1.6]], css(lit(color, 0.52)));
};

const DEBRIS: Record<NationId, Debris> = {
  azurier: {
    dust: '#a88a6c',
    pieces: [
      [3, stone(-4, -5, 7, 11, '#b8a99b')],
      [2, (b) => brokenBeam(b, 13, -8, -5, -15, AZ.timber, 3)],
      [2, stone(8, -3, 6.4, 9, '#cdb594')],
      [3, (b) => shard(b, 1, -11, 4.6, 0.4, AZ.roof)],
      [1, stone(-10, 1, 6.6, 9, '#c4b09c')],
      [3, (b) => shard(b, 10, -8.4, 4, 2, AZ.roofAlt)],
      [1, stone(1, 3, 7, 9, '#a99d94')],
      [2, (b) => brokenBeam(b, -16, -1, 4, 5.4, AZ.timber, 2.8)],
      [1, (b) => shard(b, 11, 3.4, 4.2, 1, AZ.roof)],
      [2, stone(16, 1.6, 3.8, 5, '#d8c4a4')],
      [3, (b) => shard(b, -8, -6, 4.2, 5, AZ.roof)],
      [1, stone(-4, 8, 3.2, 4, '#b7a893')],
    ],
  },
  sylvaris: {
    dust: '#a89c80',
    pieces: [
      [3, stone(-6, -5, 7, 11, '#e2d8c4')],
      [2, block(0.13, -0.17, 0, 0.27, SY.stoneDark)],
      [3, stone(3, -7, 5.6, 9, '#efe7d6')],
      [2, (b) => brokenBeam(b, 16, -5, -2, -13, SY.wood, 2.8)],
      [1, stone(-11, 0, 6, 7.6, '#d3c7b0')],
      [3, (b) => shard(b, 4, -10, 4.4, 0.6, SY.roof)],
      [1, block(0.05, 0.1, 0, 0.32, SY.stone)],
      [2, (b) => brokenBeam(b, -17, 1, -1, 7, SY.woodLight, 2.6)],
      [2, (b) => shard(b, 13, 2, 4.2, 1.4, SY.roof)],
      [1, stone(9, 6, 3.6, 4.4, SY.stoneDark)],
      [3, (b) => { dab(b.ctx, -3, -11, 2.2, 1.6, 0, '#8d6522'); dab(b.ctx, -3.4, -11.6, 1.6, 1, 0, SY.gold); }],
      [1, (b) => shard(b, -9, 6.6, 3.4, 2.6, SY.roofAlt)],
    ],
  },
  khitari: {
    dust: '#9b7142',
    pieces: [
      [3, stone(-5, -4, 7.4, 11, '#b98a4c')],
      [2, (b) => horn(b, 13, -1, 3, -19, 7, 2.6)],
      [2, (b) => shard(b, 8, -5, 6, 0.5, KH.combLight)],
      [3, (b) => shard(b, -3, -11, 5.4, 1.6, KH.comb)],
      [1, stone(-10, 1.4, 6.4, 8, '#a67c4a')],
      [1, (b) => shard(b, 1, 0, 6.4, 2.2, KH.comb)],
      [3, (b) => horn(b, -14, -2, -8, -17, -6, 2.4)],
      [2, stone(6, 4.4, 5.4, 6.4, '#c0965a')],
      [2, (b) => brokenBeam(b, -16, 3.4, 0, 8, KH.chitin, 2.8)],
      [1, (b) => shard(b, 13, 4, 4.4, 0.9, KH.combLight)],
      [3, (b) => { dab(b.ctx, 9, -7, 2.4, 1.6, 0, '#a35a18'); dab(b.ctx, 8.6, -7.5, 1.7, 1, 0, KH.amber); }],
      [1, stone(-3, 8, 3, 3.8, '#a67c4a')],
    ],
  },
};

/** Bauschutt auf einer Kachel. */
export function paintRubble(nation: NationId, level: RubbleLevel): Surface {
  const sheet = { width: 64, height: 52, anchorX: 32, anchorY: 34, seed: 71 + nation.length * 13, size: 1 };
  const { dust, pieces } = DEBRIS[nation];
  return paintLayers(nation, sheet, {}, { rim: 0.4, outline: 0.46, sun: 0.1 }, (b) => {
    const spread = 0.24 + level * 0.06;
    for (let i = 0; i < 70; i += 1) {
      const a = b.rng() * Math.PI * 2;
      const d = Math.sqrt(b.rng()) * spread;
      const [px, py] = project([Math.cos(a) * d, Math.sin(a) * d, 0]);
      dab(b.ground, px, py, 3 + b.rng() * 3.4, 1.4 + b.rng() * 1.6, 0, css(jitter(dust, 0.14, b.rng), 0.4));
    }
    dab(b.ground, 2, 2.4, 11 + level * 3, 5 + level * 1.2, 0, 'rgba(36,24,48,0.36)');
    for (const [from, draw] of pieces) if (level >= from) draw(b);
    for (let i = 0; i < 4 + level * 3; i += 1) {
      const x = (b.rng() * 2 - 1) * (12 + level * 2.6);
      dab(b.ctx, x, 4 + b.rng() * 5 - Math.abs(x) * 0.16, 1 + b.rng(), 0.7 + b.rng() * 0.4, 0, css(lit(jitter(dust, 0.2, b.rng), 0.4 + b.rng() * 0.5)));
    }
  }).surface;
}

/** Plätze eines Stapels aus sechs Stück: unten drei, darüber zwei, oben eins. */
const LOGS = [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, 2]] as const;
const STONES = [[-6, 0, 5], [5.6, 0.8, 5.2], [-0.4, 3.4, 4.8], [-0.6, -4.4, 4.8], [4, -5.4, 4.2], [-4.4, -6.2, 4]] as const;

/** Angeliefertes Holz oder angelieferter Stein auf einer Baustelle. */
export function paintPile(good: 'wood' | 'stone', count: PileCount): Surface {
  const sheet = { width: 44, height: 38, anchorX: 22, anchorY: 27, seed: good.length * 23, size: 1 };
  return paintLayers('azurier', sheet, {}, { rim: 0.4, outline: 0.46, sun: 0.08 }, (b) => {
    const spread = good === 'wood' || count > 2 ? 1 : 0.62;
    dab(b.ground, 1.6 - (1 - spread) * 14, 1.6 + (1 - spread), 15 * spread, 6 * spread, 0, 'rgba(36,24,48,0.34)');
    if (good === 'stone') {
      // Von hinten nach vorn, damit sich die Brocken richtig überdecken.
      STONES.slice(0, count).sort((p, q) => p[1] - q[1]).forEach(([x, y, r]) => boulder(b.ctx, x, y + 2, r, r * 1.35, '#aaa3ad', b.rng));
      return;
    }
    LOGS.slice(0, count).forEach(([across, level]) => {
      const [x0, y0] = project([-0.21, across * 0.115, level * 4.4 + 2.6]);
      const [x1, y1] = project([0.21, across * 0.115, level * 4.4 + 2.6]);
      line(b.ctx, [[x0, y0], [x1, y1]], '#52342a', 5.6);
      line(b.ctx, [[x0, y0 - 0.5], [x1, y1 - 0.5]], css(jitter('#9d6b43', 0.12, b.rng)), 4.2);
      line(b.ctx, [[x0, y0 - 1.7], [x1, y1 - 1.7]], 'rgba(255,226,170,0.4)', 0.9);
      dab(b.ctx, x1, y1, 2.1, 2.6, 0.3, '#e6bd86');
      dab(b.ctx, x1, y1, 1.1, 1.4, 0.3, '#b98350');
    });
  }).surface;
}
