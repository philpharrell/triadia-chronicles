import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { Gear, Outfit, Tool } from './outfits';
import type { BodyPoint, Figure } from './skeleton';

const STEEL = '#cdd6e2';
const DARK_STEEL = '#4d5464';

/** Stiellänge vor und hinter der Hand. */
const SHAFT: Partial<Record<Tool, readonly [number, number, string, number]>> = {
  axe: [11, 5, '#a06a40', 1.6], pick: [11, 5, '#a06a40', 1.6], hammer: [7.6, 3, '#a06a40', 1.7], spear: [14, 8, '#a8754a', 1.5],
  hoe: [10.4, 5.4, '#a06a40', 1.5], staff: [13, 8, '#b98a4e', 1.6], club: [6.4, 2, '#5c3b2c', 2.2], flag: [15, 5, '#8a5a38', 1.4], crowbar: [8, 3, '#6d7688', 1.5],
};

/**
 * Werkzeug in der Hand. Es liegt in der Ebene aus Blickrichtung und Höhe und dreht sich mit dem Schlag,
 * `splay` neigt es nach außen, damit es neben dem Kopf sichtbar bleibt.
 */
export function drawTool(figure: Figure, ctx: Ctx, { tool, trim }: Outfit, hand: BodyPoint, tilt: number, working: boolean): void {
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
  }
}

/** Tragegestell, Schürze, Köcher, Korb oder Umhang. `hip` und `chest` sind Höhen, `lean` das Vorbeugen am Brustkorb. */
export function drawGear(figure: Figure, ctx: Ctx, gear: Gear, outfit: Outfit, body: { hip: number; chest: number; belly: number; width: number; lean: number; swing: number }): void {
  const { hip, chest, belly, width, lean, swing } = body;
  switch (gear) {
    case 'frame': {
      // Leeres Tragegestell: zwei Holme, Sprossen und eine zusammengerollte Decke.
      const back = -width - 2.4 + lean * 0.6;
      const at = (s: number, z: number): BodyPoint => [back - (chest - z) * 0.04, s, z];
      figure.mark([back, 0, (hip + chest) / 2], () => {
        for (const [color, w] of [['#3d2622', 2.4], ['#c08a55', 1.3]] as const) {
          for (const side of [-1, 1]) line(ctx, [figure.screen(at(side * 3.5, hip - 1)), figure.screen(at(side * 3.9, chest + 5))], color, w);
          for (const z of [hip + 1.4, hip + 5, chest + 2.8]) line(ctx, [figure.screen(at(-3.8, z)), figure.screen(at(3.8, z))], color, w * 0.86);
        }
      }, -0.6);
      figure.limb([back - 1, -3.2, hip + 0.8], [back - 1, 3.2, hip + 0.8], 1.7, 1.7, '#d8c08e', -0.9);
      for (const side of [-1, 1]) figure.limb([width * 0.5 + lean * 0.6, side * width * 0.72, chest - 0.4], [width * 0.42 + lean * 0.4, side * width * 0.8, hip + 3.4], 0.62, 0.62, '#6d432c', 1.1);
      break;
    }
    case 'apron':
      figure.limb([belly * 0.36, 0, hip - 1.4], [belly * 0.42 + lean * 0.4, 0, hip + 4], belly * 0.82, belly * 0.7, outfit.cloth === '#f3e4c8' ? '#c9503c' : '#8a5a38', 0.8);
      figure.limb([belly * 0.52, -belly * 0.4, hip + 0.8], [belly * 0.52, belly * 0.4, hip + 0.8], 1.05, 1.05, '#5d3a28', 1.6);
      break;
    case 'quiver':
      figure.limb([-width - 0.6, 2.2, hip + 2], [-width - 1.4 + lean * 0.6, -1.8, chest + 1.4], 1.7, 2, '#7a4a30', -0.7);
      figure.mark([-width - 1.4 + lean * 0.6, -1.8, chest + 1.4], () => {
        for (const [ds, color] of [[-1.1, '#d8573f'], [0, '#fff3d8'], [1.1, '#d8573f']] as const) {
          const foot = figure.screen([-width - 1.4 + lean * 0.6, -1.8 + ds, chest + 2]);
          const tip = figure.screen([-width - 1.8 + lean * 0.6, -2.8 + ds * 1.5, chest + 6.6]);
          line(ctx, [foot, tip], '#4d3226', 0.9);
          line(ctx, [[(foot[0] + tip[0]) / 2, (foot[1] + tip[1]) / 2], tip], color, 1.8);
        }
      }, -0.4);
      break;
    case 'basket':
      figure.limb([-width - 1.6, 0, hip + 1.4], [-width - 2 + lean * 0.5, 0, chest - 0.8], 2.9, 3.5, '#b98042', -0.8);
      figure.mark([-width - 2 + lean * 0.5, 0, chest + 0.6], (x, y) => {
        dab(ctx, x, y - 1, 4, 2.2, 0, '#6d4526');
        dab(ctx, x, y - 1.2, 3.5, 1.8, 0, '#e8bb74');
        for (const [dx, dy, color] of [[-1.6, -1.8, '#6fae4c'], [0.4, -2.4, '#8cc85c'], [1.8, -1.6, '#5a9a44']] as const) dab(ctx, x + dx, y + dy, 1.5, 1.2, 0, color);
      }, -0.5);
      break;
    case 'pack': {
      // Hoher Reiserucksack mit Schlafrolle und Kochtopf.
      const back = -width - 2.2 + lean * 0.5;
      figure.limb([back, 0, hip + 1.6], [back - 0.3, 0, chest + 1.4], 3.7, 3.4, '#9a6a3c', -0.8);
      figure.limb([back - 0.4, -3.8, chest + 5], [back - 0.4, 3.8, chest + 5], 1.9, 1.9, '#5f8a86', -0.6);
      figure.limb([back - 2.6, 0, hip + 1], [back - 2.6, 0, hip + 3], 2, 2, '#c08a55', -1.4);
      figure.ball([back - 0.6, 3.9, hip + 2], 1.7, '#7b8496', -0.6);
      for (const side of [-1, 1]) figure.limb([width * 0.5 + lean * 0.6, side * width * 0.72, chest - 0.4], [width * 0.42 + lean * 0.4, side * width * 0.8, hip + 3.4], 0.62, 0.62, '#5d3a28', 1.1);
      break;
    }
    case 'satchel':
      // Umhängetasche voller Zeitungen an der linken Hüfte.
      figure.limb([width * 0.7 + lean * 0.5, width * 0.7, chest - 0.6], [0.6, -belly * 0.9, hip + 1.8], 0.6, 0.6, '#5d3a28', 1.2);
      figure.limb([-0.8, -belly - 1, hip - 0.4], [1.4, -belly - 1, hip - 0.4], 2.4, 2.4, '#a8743a', 0.5);
      figure.limb([-0.8, -belly - 1, hip + 2], [1.4, -belly - 1, hip + 2.2], 1.5, 1.5, '#fffaf0', 0.4);
      break;
    case 'cloak':
      figure.limb([-3.4 - Math.abs(swing) * 1.1, 0, hip - 2.6], [-2.4 + lean * 0.5, 0, chest], 4.5, 2.9, outfit.hatColor, -0.2);
      figure.ball([width * 0.86 + lean * 0.7, 0, chest - 0.2], 1.1, outfit.trim, 1.6);
      break;
    case 'none':
      break;
  }
}
