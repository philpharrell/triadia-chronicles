import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { Outfit, Tool } from './outfits';
import type { BodyPoint, Figure } from './skeleton';
import { drawWeapon } from './weapons';

const STEEL = '#cdd6e2';
const DARK_STEEL = '#4d5464';

/** Stiellänge vor und hinter der Hand. */
const SHAFT: Partial<Record<Tool, readonly [number, number, string, number]>> = {
  axe: [11, 5, '#a06a40', 1.6], pick: [11, 5, '#a06a40', 1.6], hammer: [7.6, 3, '#a06a40', 1.7], spear: [14, 8, '#a8754a', 1.5],
  hoe: [10.4, 5.4, '#a06a40', 1.5], staff: [13, 8, '#b98a4e', 1.6], club: [6.4, 2, '#5c3b2c', 2.2], flag: [15, 5, '#8a5a38', 1.4], crowbar: [8, 3, '#6d7688', 1.5],
  dipper: [9, 5, '#a06a40', 1.5],
};

/**
 * Werkzeug in der Hand. Es liegt in der Ebene aus Blickrichtung und Höhe und dreht sich mit dem Schlag,
 * `splay` neigt es nach außen, damit es neben dem Kopf sichtbar bleibt.
 */
export function drawTool(figure: Figure, ctx: Ctx, outfit: Outfit, hand: BodyPoint, tilt: number, working: boolean, side = 1): void {
  const { tool, trim } = outfit;
  const [f, s, z] = hand;
  const splay = working ? 0.04 : 0.24;
  const along = (d: number, front = 0, aside = 0): BodyPoint => [
    f + Math.sin(tilt) * d + Math.cos(tilt) * front,
    s + splay * d + aside,
    z + Math.cos(tilt) * d - Math.sin(tilt) * front,
  ];
  const shaft = SHAFT[tool];
  // Beim Stoß rutscht die Hand nach vorn, der Speer bleibt im Bild.
  const thrust = tool === 'spear' && working;
  const fore = thrust ? 8 : shaft?.[0] ?? 0;
  if (shaft) {
    const [, back, color, width] = shaft;
    figure.mark(along(fore * 0.3), () => {
      const path = [figure.screen(along(thrust ? -13 : -back)), figure.screen(along(fore))];
      line(ctx, path, '#3d2622', width + 1);
      line(ctx, path, color, width);
    }, 0.4);
  }
  /** Wie breit der Kopf auf dem Bild wird, wenn er sich zu dieser Seite dreht. */
  const spread = (side: number): number => {
    const [ox, oy] = figure.screen(along(0));
    const [ux, uy] = figure.screen(along(1));
    const [vx, vy] = figure.screen(along(0, 0.82, 0.6 * side));
    return Math.abs((ux - ox) * (vy - oy) - (uy - oy) * (vx - ox));
  };
  const openSide = spread(-1) > spread(1) + 0.01 ? -1 : 1;
  /** Punkte des Kopfs: Abstand zum Stielende und nach vorn. Leicht zur offenen Seite gedreht bleibt er aus jeder Richtung lesbar. */
  const shape = (points: readonly (readonly [number, number])[], grow = 1): (readonly [number, number])[] =>
    points.map(([d, front]) => figure.screen(along(fore + d * grow, front * 0.82 * grow, front * 0.6 * grow * openSide)));
  const head = (draw: () => void, bias = 0.7): void => figure.mark(along(fore), draw, bias);
  switch (tool) {
    case 'axe':
      head(() => {
        poly(ctx, shape([[-3.2, -1.4], [0.8, -1.4], [1.8, 5.6], [-0.4, 6.6], [-4.6, 5.8]]), DARK_STEEL);
        poly(ctx, shape([[-2.4, -0.7], [0, -0.7], [0.9, 4.6], [-3.6, 4.6]]), '#9aa4b6');
        poly(ctx, shape([[0.9, 4.2], [1.2, 5.3], [-0.6, 6], [-3.9, 5.3], [-3.5, 4.2]]), '#f1f5fa');
      });
      break;
    case 'pick':
      head(() => {
        line(ctx, shape([[-3.6, -6.4], [-0.6, -3], [0.2, 0], [-0.6, 3], [-3.6, 6.4]]), DARK_STEEL, 3.4);
        line(ctx, shape([[-3.2, -5.8], [-0.4, -2.8], [0.4, 0], [-0.4, 2.8], [-3.2, 5.8]]), STEEL, 1.6);
      });
      break;
    case 'hammer':
      head(() => {
        poly(ctx, shape([[-3, -4.4], [1.8, -4.4], [1.8, 4.4], [-3, 4.4]]), DARK_STEEL);
        poly(ctx, shape([[-2.2, -3.6], [1, -3.6], [1, 3.6], [-2.2, 3.6]]), '#9aa4b6');
        poly(ctx, shape([[-0.4, -3.6], [1, -3.6], [1, 3.6], [-0.4, 3.6]]), '#e4eaf2');
      });
      break;
    case 'spear':
      head(() => {
        poly(ctx, shape([[-0.6, -2.6], [5, 0], [-0.6, 2.6], [-1.6, 0]]), DARK_STEEL);
        poly(ctx, shape([[0, -1.7], [3.8, 0], [0, 1.7]]), '#e4eaf2');
        line(ctx, shape([[-2, -0.9], [-2, 0.9]]), trim, 1.8);
      });
      break;
    case 'hoe':
      head(() => {
        line(ctx, shape([[0, 0], [-0.4, 3], [-3.4, 5]]), DARK_STEEL, 3);
        line(ctx, shape([[0, 0], [-0.4, 3], [-3.4, 5]]), STEEL, 1.5);
      });
      break;
    case 'staff':
      head(() => {
        const [x, y] = figure.screen(along(fore));
        dab(ctx, x, y - 1.4, 3, 3, 0, '#5d3b2a');
        dab(ctx, x, y - 1.4, 2.4, 2.4, 0, trim);
        dab(ctx, x - 0.6, y - 2.1, 1, 0.9, 0, '#fff8d8');
      });
      break;
    case 'flag':
      head(() => {
        const [x, y] = figure.screen(along(fore));
        poly(ctx, [[x, y - 1], [x + 8, y + 0.8], [x, y + 5.2]], '#7a3a24');
        poly(ctx, [[x + 0.4, y - 0.3], [x + 6.6, y + 0.9], [x + 0.4, y + 4.4]], trim);
      });
      break;
    case 'book':
      figure.mark(hand, (x, y) => {
        poly(ctx, [[x - 3.2, y - 3.4], [x + 3.2, y - 4], [x + 3.2, y + 1.4], [x - 3.2, y + 2]], '#5f2626');
        poly(ctx, [[x - 2.6, y - 2.9], [x + 2.7, y - 3.4], [x + 2.7, y + 0.8], [x - 2.6, y + 1.3]], '#a84a46');
        line(ctx, [[x - 2.6, y + 1.5], [x + 2.6, y + 1]], '#fff3d8', 1);
      }, 0.6);
      break;
    case 'paper':
      figure.mark(hand, (x, y) => {
        poly(ctx, [[x - 2.2, y - 3.8], [x + 2.8, y - 4.2], [x + 3, y + 1.8], [x - 2, y + 2.2]], '#fffaf0');
        for (const o of [-2.2, -0.7, 0.8]) line(ctx, [[x - 1.1, y + o], [x + 1.9, y + o - 0.2]], '#7a6a60', 0.6);
      }, 0.6);
      break;
    case 'mug':
      figure.mark(hand, (x, y) => {
        dab(ctx, x, y - 0.4, 2.5, 2.8, 0, '#7a4a24');
        dab(ctx, x, y - 0.4, 2, 2.3, 0, '#c9812f');
        dab(ctx, x, y - 2.6, 2.3, 1.3, 0, '#fff6df');
      }, 0.6);
      break;
    case 'spyglass': {
      // Am Gürtel zeigt es schräg nach oben, beim Ausschau halten waagerecht vom Auge weg.
      const from: BodyPoint = [f - (working ? 1.4 : 1), s, z - (working ? 0 : 1)];
      const at = (d: number): BodyPoint => working ? [f + d, s + d * 0.1, z + 0.4 + d * 0.06] : [f + d * 0.72, s + d * 0.3, z + d * 0.62];
      figure.mark(at(4), () => {
        const [a, b, c, end] = [from, at(3), at(5.6), at(8.6)].map((point) => figure.screen(point));
        if (!a || !b || !c || !end) return;
        line(ctx, [a, end], '#3f2616', 4.4);
        line(ctx, [a, b], '#a86a2c', 2.4);
        line(ctx, [b, c], '#f0c04e', 3);
        line(ctx, [c, end], '#c98a34', 3.4);
        dab(ctx, end[0], end[1], 1.5, 1.7, 0, '#cfeaf2');
      }, 1.4);
      break;
    }
    case 'purse':
      figure.mark(hand, (x, y) => {
        dab(ctx, x, y + 2, 3.6, 3.7, 0, '#5a3820');
        dab(ctx, x, y + 2, 3, 3.1, 0, '#c9944a');
        dab(ctx, x - 0.9, y + 1, 1.1, 1.2, 0, '#e8c07a');
        line(ctx, [[x - 1.5, y - 1], [x + 1.5, y - 1]], '#7a3a24', 1.2);
        dab(ctx, x + 0.4, y + 2.6, 1.4, 1.4, 0, '#ffd75e');
      }, 0.6);
      break;
    case 'crowbar':
      head(() => line(ctx, shape([[-0.4, 0], [1.2, 1], [1, 3], [-0.8, 3.6]]), '#c3cad6', 1.7));
      break;
    case 'dipper':
      // Honiglöffel mit Rillen, von dem es golden tropft.
      head(() => {
        const [x, y] = figure.screen(along(fore));
        for (const d of [-2.4, -0.8, 0.8, 2.4]) {
          const [rx, ry] = figure.screen(along(fore + d));
          dab(ctx, rx, ry, 3.1 - Math.abs(d) * 0.3, 1.5, 0, '#6d3f1c');
          dab(ctx, rx, ry - 0.2, 2.5 - Math.abs(d) * 0.3, 0.95, 0, '#ffb52e');
        }
        line(ctx, [[x + 1, y + 1], [x + 1, y + 5]], '#ffb52e', 1.2);
        dab(ctx, x + 1, y + 5.2, 0.9, 1.2, 0, '#ffd75e');
      });
      break;
    case 'bow':
      figure.mark(hand, () => bow(figure, ctx, hand, working ? tilt : 0, working), 0.6);
      break;
    case 'club':
      figure.mark(along(fore), () => {
        const path = [figure.screen(along(2)), figure.screen(along(fore + 0.8))];
        line(ctx, path, '#2c1b20', 3.6);
        line(ctx, path, '#8a5638', 2.4);
        dab(ctx, ...figure.screen(along(1.8)), 1.3, 1.3, 0, trim);
      }, 0.6);
      break;
    case 'none':
      break;
    default:
      drawWeapon(figure, ctx, outfit, hand, tilt, working, side);
  }
}

/** Langbogen in der Ebene aus Blickrichtung und Höhe. `draw` 0 bis 1 spannt die Sehne. */
function bow(figure: Figure, ctx: Ctx, [f, s, z]: BodyPoint, draw: number, working: boolean): void {
  const lean = working ? 0 : 0.5;
  const at = (up: number, front: number): readonly [number, number] => figure.screen([f + front + up * lean * 0.5, s + (working ? 0 : up * 0.12), z + up]);
  const limbs = [at(-9.6, -3.4), at(-7, -0.8), at(-3.4, 0.6), at(0, 0.2), at(3.4, 0.6), at(7, -0.8), at(9.6, -3.4)];
  const notch = at(0, -3.4 - draw * 5.6);
  line(ctx, [at(-9.6, -3.4), notch, at(9.6, -3.4)], '#fff3dc', 0.7);
  line(ctx, limbs, '#3d2622', 2.9);
  line(ctx, limbs, '#b9753c', 1.7);
  line(ctx, [at(-1.4, 0.4), at(1.4, 0.4)], '#e2b93b', 2.6);
  if (working && draw > 0.08) {
    line(ctx, [notch, at(0, 5.4)], '#6b4630', 1.2);
    line(ctx, [at(0, 4.6), at(0, 7)], '#e4eaf2', 2);
  }
}
