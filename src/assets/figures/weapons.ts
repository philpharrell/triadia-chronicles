import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { Outfit } from './outfits';
import type { BodyPoint, Figure } from './skeleton';

const OUTLINE = '#3a2430';
const STEEL = '#aab6c6';
const SHINE = '#f1f5fa';

/** Waffe in einer Hand. `side` ist 1 für die rechte, -1 für die linke Hand, `tilt` die Neigung nach vorn. */
interface Grip { figure: Figure; ctx: Ctx; outfit: Outfit; hand: BodyPoint; tilt: number; working: boolean; side: number }

/** Punkt an der Waffe: Abstand von der Hand, Lage nach vorn und zur Seite. */
function along({ hand: [f, s, z], tilt, working, side }: Grip, d: number, front = 0, aside = 0): BodyPoint {
  const splay = (working ? 0.05 : 0.26) * side;
  return [f + Math.sin(tilt) * d + Math.cos(tilt) * front, s + splay * d + aside, z + Math.cos(tilt) * d - Math.sin(tilt) * front];
}

/** Fläche quer zum Stiel. Etwas zur Seite gedreht bleibt sie aus jeder Richtung breit genug. */
function face(grip: Grip, points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  const { figure } = grip;
  const width = (turn: number): number => {
    const [ox, oy] = figure.screen(along(grip, 0));
    const [ux, uy] = figure.screen(along(grip, 1));
    const [vx, vy] = figure.screen(along(grip, 0, 0.82, 0.6 * turn));
    return Math.abs((ux - ox) * (vy - oy) - (uy - oy) * (vx - ox));
  };
  const turn = width(-1) > width(1) + 0.01 ? -1 : 1;
  return points.map(([d, front]) => figure.screen(along(grip, d, front * 0.82, front * 0.6 * turn)));
}

function shaft(grip: Grip, from: number, to: number, color: string, width: number): void {
  const { figure, ctx } = grip;
  const path = [figure.screen(along(grip, from)), figure.screen(along(grip, to))];
  line(ctx, path, OUTLINE, width + 1.1);
  line(ctx, path, color, width);
}

function blade(grip: Grip, length: number, half: number, trim: string): void {
  const { ctx } = grip;
  shaft(grip, -3, 1, '#6d432c', 1.7);
  poly(ctx, face(grip, [[1, -half - 0.6], [length - 3, -half - 0.4], [length + 1, 0], [length - 3, half + 0.4], [1, half + 0.6]]), '#4d5464');
  poly(ctx, face(grip, [[1.4, -half], [length - 3.2, -half * 0.9], [length, 0], [1.4, 0]]), STEEL);
  poly(ctx, face(grip, [[1.4, half], [length - 3.2, half * 0.9], [length, 0], [1.4, 0]]), SHINE);
  line(ctx, face(grip, [[1.2, -half - 2], [1.2, half + 2]]), OUTLINE, 2.6);
  line(ctx, face(grip, [[1.2, -half - 1.7], [1.2, half + 1.7]]), trim, 1.5);
}

function flame(ctx: Ctx, x: number, y: number, s: number): void {
  for (const [color, k] of [['#e2562a', 1], ['#ff9d2e', 0.7], ['#fff0a8', 0.38]] as const) {
    const r = 3.4 * s * k;
    poly(ctx, [[x - r, y], [x - r * 0.9, y - r * 1.1], [x - r * 0.2, y - r * 2.6], [x + r * 0.5, y - r * 1.5], [x + r, y - r * 0.4], [x + r * 0.6, y + r * 0.7], [x - r * 0.5, y + r * 0.7]], color);
  }
}

/** Leuchtende Kugel oder Kristall am Stab. */
function gem(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  poly(ctx, [[x, y - r * 1.7], [x + r * 1.1, y - r * 0.2], [x, y + r * 1.4], [x - r * 1.1, y - r * 0.2]], OUTLINE);
  poly(ctx, [[x, y - r * 1.4], [x + r * 0.85, y - r * 0.2], [x, y + r * 1.1], [x - r * 0.85, y - r * 0.2]], color);
  poly(ctx, [[x, y - r * 1.4], [x - r * 0.1, y - r * 0.1], [x - r * 0.85, y - r * 0.2]], '#ffffffcc');
}

/** Schwerter, Hammer, Armbrust, Klauen, Stäbe und alles, was Saboteure und Alchemistinnen werfen. */
export function drawWeapon(figure: Figure, ctx: Ctx, outfit: Outfit, hand: BodyPoint, tilt: number, working: boolean, side: number): void {
  const grip: Grip = { figure, ctx, outfit, hand, tilt, working, side };
  const at = (d: number, draw: () => void, bias = 0.7): void => figure.mark(along(grip, d), draw, bias);
  const { trim } = outfit;
  switch (outfit.tool) {
    case 'sword':
      at(5, () => blade(grip, 13, 1.25, trim));
      break;
    case 'longsword':
      at(8, () => { shaft(grip, -6, 1, '#5d3a28', 1.8); blade(grip, 20, 1.35, trim); });
      break;
    case 'maul':
      at(3, () => shaft(grip, -6, 13, '#a06a40', 2.1), 0.4);
      at(12, () => {
        poly(ctx, face(grip, [[8.6, -6.6], [15.4, -6.6], [15.4, 6.6], [8.6, 6.6]]), OUTLINE);
        poly(ctx, face(grip, [[9.3, -5.9], [14.7, -5.9], [14.7, 5.9], [9.3, 5.9]]), '#8c97a8');
        poly(ctx, face(grip, [[12.8, -5.9], [14.7, -5.9], [14.7, 5.9], [12.8, 5.9]]), '#dfe6ef');
        for (const front of [-3.9, 3.9]) line(ctx, face(grip, [[9.3, front], [14.7, front]]), trim, 1.7);
      });
      break;
    case 'axes':
      at(2, () => shaft(grip, -3, 10, '#7a4a2c', 1.7), 0.4);
      at(9, () => {
        poly(ctx, face(grip, [[5.6, 0], [4, 5.4], [8, 6.8], [12, 5.2], [10, 0]]), OUTLINE);
        poly(ctx, face(grip, [[6.4, 0.6], [5, 4.9], [8, 6], [11, 4.7], [9.3, 0.6]]), '#c79a5c');
        poly(ctx, face(grip, [[5, 4.6], [8, 5], [11, 4.4], [8, 6.2]]), '#fff0cf');
      });
      break;
    case 'claws':
      // Drei gebogene Klingen am Handrücken.
      figure.mark(hand, () => {
        for (const o of [-1.5, 0, 1.5]) {
          const path = [[0, 0], [4.4, 0.8], [8.2, 0]].map(([d = 0, up = 0]) => figure.screen([hand[0] + d * Math.cos(tilt * 0.5) + 0.6, hand[1] + o * 1.1, hand[2] + (working ? 0.6 : -0.6) + up + o * 0.3 - d * Math.sin(working ? tilt * 0.6 : 0.9)]));
          line(ctx, path, OUTLINE, 2.2);
          line(ctx, path, '#ffe6b0', 1.2);
        }
      }, 0.9);
      figure.ball([hand[0], hand[1], hand[2] + 0.6], 1.9, outfit.armor ?? '#8a4a24', 0.7);
      break;
    case 'crossbow': {
      // In Ruhe schräg vor dem Körper, beim Zielen waagerecht. `tilt` hebt sie beim Rückstoß.
      const rise = working ? tilt * 0.8 : 0.75;
      const bolt = (d: number, aside = 0, up = 0): readonly [number, number] => figure.screen([hand[0] + Math.cos(rise) * d, hand[1] + aside, hand[2] + 0.6 + Math.sin(rise) * d + up]);
      figure.mark([hand[0] + 4, hand[1], hand[2] + 1], () => {
        const bow = [bolt(6.2, -7.4), bolt(8.2, -4), bolt(8.8), bolt(8.2, 4), bolt(6.2, 7.4)];
        line(ctx, [bolt(6.2, -7.4), bolt(working && tilt > 0.1 ? 6 : 2), bolt(6.2, 7.4)], '#fff3dc', 0.7);
        line(ctx, [bolt(-5), bolt(9)], OUTLINE, 3.2);
        line(ctx, [bolt(-5), bolt(9)], '#a8703f', 2);
        line(ctx, bow, OUTLINE, 2.8);
        line(ctx, bow, trim, 1.6);
        if (!(working && tilt > 0.1)) line(ctx, [bolt(2, 0, 0.9), bolt(10.6, 0, 0.9)], '#e4eaf2', 1.2);
      }, 1);
      break;
    }
    case 'torch':
      at(3, () => shaft(grip, -3, 7, '#8a5a38', 1.9), 0.4);
      at(8, () => { const [x, y] = figure.screen(along(grip, 8)); dab(ctx, x, y, 2.2, 2, 0, OUTLINE); flame(ctx, x, y - 0.6, 1.15); });
      break;
    case 'bomb':
      figure.mark(hand, (x, y) => {
        dab(ctx, x, y + 0.4, 3.9, 3.9, 0, '#1b1626');
        dab(ctx, x, y + 0.4, 3.3, 3.3, 0, '#48465c');
        dab(ctx, x - 1.2, y - 0.8, 1, 0.8, -0.5, '#c4c8dc');
        line(ctx, [[x + 1, y - 3], [x + 2.6, y - 5.6]], '#efe0b8', 1);
        dab(ctx, x + 2.8, y - 6, 1.5, 1.5, 0, '#ff9d2e');
        dab(ctx, x + 2.8, y - 6, 0.7, 0.7, 0, '#fff6c4');
      }, 0.8);
      break;
    case 'rod':
      at(3, () => { shaft(grip, -9, 13, '#8a5a34', 1.7); line(ctx, face(grip, [[10.4, -2.6], [13.2, -2.4], [15.4, -0.8]]), trim, 1.3); line(ctx, face(grip, [[10.4, 2.6], [13.2, 2.4], [15.4, 0.8]]), trim, 1.3); }, 0.4);
      at(15, () => { const [x, y] = figure.screen(along(grip, 15.6)); gem(ctx, x, y, working && tilt > 0.5 ? 3.5 : 2.6, outfit.glow ?? '#7fe3ff'); });
      break;
    case 'orb':
      figure.mark([hand[0] + 2, 0, hand[2] + 2.6], (x, y) => {
        const r = working && tilt > 0.4 ? 3.9 : 3;
        dab(ctx, x, y, r + 0.6, r + 0.6, 0, '#7a3f18');
        dab(ctx, x, y, r, r, 0, outfit.glow ?? '#ffc34a');
        dab(ctx, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.32, -0.5, '#fffbe6');
      }, 1.6);
      break;
    case 'potion':
      // Im Wurf ist die Hand nach dem Loslassen kurz leer.
      if (working && tilt > 0.7) break;
      figure.mark(hand, (x, y) => {
        line(ctx, [[x, y - 0.5], [x, y - 5]], OUTLINE, 3.4);
        line(ctx, [[x, y - 0.5], [x, y - 4.6]], '#e4f4ee', 2);
        dab(ctx, x, y + 1.4, 4, 3.8, 0, OUTLINE);
        dab(ctx, x, y + 1.4, 3.4, 3.2, 0, outfit.glow ?? '#7ee08a');
        dab(ctx, x - 1.2, y + 0.2, 0.9, 1.1, 0.4, '#ffffffdd');
        dab(ctx, x, y - 5.2, 1.4, 0.9, 0, '#a8703f');
      }, 0.8);
      break;
    case 'flame':
      // Der Feueratem beginnt am Mund, die Hände bleiben frei.
      if (working && tilt > 0.5) figure.mark([hand[0] + 3.4, 0, hand[2] + 1.6], (x, y) => { flame(ctx, x, y + 1, 1 + tilt * 0.4); }, 3.4);
      break;
    default:
      break;
  }
}
