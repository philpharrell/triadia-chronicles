import { honeyJar } from '../kit/honey';
import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import { drawBackpack } from './armor';
import type { Gear, Outfit } from './outfits';
import type { BodyPoint, Figure } from './skeleton';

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
    case 'honey': {
      // Honigglas in einem Tragegestell auf dem Rücken.
      const back = -width - 2.8 + lean * 0.5;
      figure.limb([back + 1.4, -2.8, hip + 2.6], [back + 1.4, 2.8, hip + 2.6], 1.3, 1.3, '#6d432c', -0.7);
      figure.mark([back - 0.4, 0, hip + 2], (x, y) => honeyJar(ctx, x, y, 0.92), 0.4);
      break;
    }
    case 'shield': {
      // Runder Holzschild mit Goldrand am linken Arm.
      const [board, sign] = outfit.crest ?? ['#9a6238', '#6fae4c'];
      figure.mark([1.6, -width - 2.6, hip + 3.4], (x, y) => {
        const turn = Math.max(0.42, Math.abs(figure.toward(0.45, -1)));
        dab(ctx, x, y, 5.9 * turn, 6.3, 0, '#4d3226');
        dab(ctx, x, y, 5.3 * turn, 5.7, 0, '#e2b93b');
        dab(ctx, x, y, 4.2 * turn, 4.6, 0, board);
        dab(ctx, x - 0.8 * turn, y - 1, 2.6 * turn, 2.6, 0, css(mix(board, '#ffe9c0', 0.24)));
        poly(ctx, [[x, y - 3.2], [x + 1.7 * turn, y], [x, y + 3.2], [x - 1.7 * turn, y]], sign);
      }, 2.4);
      break;
    }
    case 'none':
      break;
    default:
      drawBackpack(figure, ctx, outfit, body);
  }
}
