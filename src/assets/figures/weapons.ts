import { mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { poly } from '../kit/surface';
import type { Outfit } from './outfits';
import { fillPlate, gleam, plate, scratch } from './plate';
import type { BodyPoint, Fabric, Figure } from './skeleton';

const STEEL = '#b4bfce';
const BRONZE = '#c79a5c';
const METAL: Fabric = { mat: 'metal', soft: 0.25 };

/** Waffe in einer Hand. `side` ist 1 für die rechte, -1 für die linke Hand, `tilt` die Neigung nach vorn. */
interface Grip { figure: Figure; ctx: Ctx; outfit: Outfit; hand: BodyPoint; tilt: number; working: boolean; side: number }

/** Punkt an der Waffe: Abstand von der Hand, Lage nach vorn und zur Seite. */
function along({ hand: [f, s, z], tilt, working, side }: Grip, d: number, front = 0, aside = 0): BodyPoint {
  const splay = (working ? 0.05 : 0.26) * side;
  return [f + Math.sin(tilt) * d + Math.cos(tilt) * front, s + splay * d + aside, z + Math.cos(tilt) * d - Math.sin(tilt) * front];
}

/** Fläche quer zum Stiel. Etwas zur Seite gedreht bleibt sie aus jeder Richtung breit genug. */
function face(grip: Grip, points: readonly (readonly [number, number])[]): BodyPoint[] {
  const { figure } = grip;
  const width = (turn: number): number => {
    const [ox, oy] = figure.screen(along(grip, 0));
    const [ux, uy] = figure.screen(along(grip, 1));
    const [vx, vy] = figure.screen(along(grip, 0, 0.82, 0.6 * turn));
    return Math.abs((ux - ox) * (vy - oy) - (uy - oy) * (vx - ox));
  };
  const turn = width(-1) > width(1) + 0.01 ? -1 : 1;
  return points.map(([d, front]) => along(grip, d, front * 0.82, front * 0.6 * turn));
}

function shaft(grip: Grip, from: number, to: number, color: string, r: number): void {
  const { figure, side } = grip;
  figure.limb(along(grip, from), along(grip, to), r, r * 0.94, color, 0.15, { part: `schaft${side}`, mat: 'wood', ink: 0.34 });
  figure.limb(along(grip, -1.7), along(grip, 1.4), r * 1.2, r * 1.2, '#5d3a28', 0.2, { part: `griff${side}`, mat: 'leather', ink: 0.26 });
}

function blade(grip: Grip, length: number, half: number, trim: string): void {
  const { figure, side } = grip;
  figure.limb(along(grip, -2.8), along(grip, 1), 0.72, 0.72, '#6d432c', 0.2, { part: `heft${side}`, mat: 'leather', ink: 0.3 });
  figure.ball(along(grip, -3.4), 0.98, trim, 0.2, { ...METAL, part: `knauf${side}`, ink: 0.3 });
  plate(figure, face(grip, [[1.6, -half], [length * 0.55, -half * 0.92], [length - 2.6, -half * 0.86], [length + 1, 0], [length - 2.6, half * 0.86], [length * 0.55, half * 0.92], [1.6, half]]), STEEL, 0.5, { shine: 0.4 }, (pen, spots) => {
    const [a, , , tip, d, , f] = spots;
    if (!a || !tip || !d || !f) return;
    // Helle Schneide und Hohlkehle.
    scratch(pen, [f, d, tip], '#ffffff', 0.5);
    const root = [(a[0] + f[0]) / 2, (a[1] + f[1]) / 2] as const;
    scratch(pen, [root, [root[0] + (tip[0] - root[0]) * 0.72, root[1] + (tip[1] - root[1]) * 0.72]], 'rgba(70,80,104,0.65)', 0.44);
  });
  const [a, b] = face(grip, [[1.3, -half - 2], [1.3, half + 2]]);
  if (a && b) figure.limb(a, b, 0.62, 0.62, trim, 0.7, { ...METAL, part: `parier${side}`, ink: 0.3 });
}

function flame(ctx: Ctx, x: number, y: number, s: number): void {
  for (const [color, k] of [['#d2452a', 1], ['#ff8a2a', 0.76], ['#ffc74a', 0.5], ['#fff6c4', 0.26]] as const) {
    const r = 3.6 * s * k;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.8);
    ctx.bezierCurveTo(x - r * 1.5, y + r * 0.6, x - r * 1.1, y - r * 0.9, x - r * 0.3, y - r * 2.7);
    ctx.bezierCurveTo(x - r * 0.1, y - r * 1.7, x + r * 0.5, y - r * 1.9, x + r * 0.7, y - r * 1.3);
    ctx.bezierCurveTo(x + r * 1.5, y - r * 0.3, x + r * 1.1, y + r * 0.8, x, y + r * 0.8);
    ctx.fill();
  }
}

/** Leuchtender Kristall am Stab. */
function gem(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  fillPlate(ctx, [[x, y - r * 1.5], [x + r * 0.95, y - r * 0.3], [x + r * 0.6, y + r * 0.8], [x, y + r * 1.2], [x - r * 0.6, y + r * 0.8], [x - r * 0.95, y - r * 0.3]], color, { shine: 0.4 });
  poly(ctx, [[x, y - r * 1.5], [x - r * 0.12, y - r * 0.2], [x - r * 0.95, y - r * 0.3]], '#ffffffcc');
  poly(ctx, [[x - r * 0.12, y - r * 0.2], [x + r * 0.95, y - r * 0.3], [x, y + r * 1.2]], '#ffffff3a');
}

/** Blütenkelch am Stab der Heilerin. */
function flower(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    gleam(ctx, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.8, r * 0.62, r * 0.56, i % 2 ? color : mix(color, '#ffffff', 0.25));
  }
  gleam(ctx, x, y, r * 0.6, r * 0.56, '#ffe27a', true);
}

/** Schwerter, Hammer, Armbrust, Klauen, Stäbe und alles, was Saboteure und Alchemistinnen werfen. */
export function drawWeapon(figure: Figure, ctx: Ctx, outfit: Outfit, hand: BodyPoint, tilt: number, working: boolean, side: number): void {
  const grip: Grip = { figure, ctx, outfit, hand, tilt, working, side };
  const { trim } = outfit;
  switch (outfit.tool) {
    case 'sword':
      blade(grip, 13.4, 1.3, trim);
      break;
    case 'longsword':
      shaft(grip, -6, 1, '#5d3a28', 0.8);
      blade(grip, 20.4, 1.4, trim);
      break;
    case 'maul': {
      shaft(grip, -6, 13, '#a06a40', 0.94);
      const at = (front: number, d = 12): BodyPoint => face(grip, [[d, front]])[0] ?? hand;
      // Kantiger Stahlkopf mit breiten Schlagflächen und Keil.
      plate(figure, face(grip, [[9.4, -4.2], [8.6, -4.6], [8.6, -6.8], [15.6, -6.8], [15.6, -4.6], [14.8, -4.2], [14.8, 4.2], [15.6, 4.6], [15.6, 6.8], [8.6, 6.8], [8.6, 4.6], [9.4, 4.2]]), '#9aa5b6', 0.8, { shine: 0.42 }, (pen, spots) => {
        const [a, b, c, d, e, f, g, h, i, j, k, l] = spots;
        for (const [p, q] of [[a, f], [l, g], [b, e], [k, h]] as const) if (p && q) scratch(pen, [p, q], 'rgba(56,60,80,0.6)', 0.4);
        for (const [p, q] of [[c, d], [i, j]] as const) if (p && q) scratch(pen, [p, q], '#f2f6fb', 0.6);
      });
      for (const front of [-3.2, 3.2]) figure.limb(at(front, 9.2), at(front, 15), 0.6, 0.6, trim, 1.2, { ...METAL, part: `band${front}`, ink: 0.3 });
      figure.limb(at(0, 9), at(0, 15.6), 1.3, 1.3, '#6d7688', 1, { ...METAL, part: 'oese' });
      break;
    }
    case 'axes':
      shaft(grip, -3, 10, '#7a4a2c', 0.74);
      plate(figure, face(grip, [[6.6, 0.4], [4.6, 4.4], [5, 6.2], [8, 7], [11.4, 6], [11.6, 4.2], [9.6, 0.4]]), BRONZE, 0.6, { shine: 0.4 }, (pen, spots) => {
        scratch(pen, spots.slice(1, 6), '#fff0cf', 0.55);
        const [a, , , b] = spots;
        if (a && b) scratch(pen, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]], 'rgba(92,52,30,0.6)', 0.5);
      });
      figure.limb(along(grip, 6.4), along(grip, 9.8), 1, 1, '#5d3a28', 0.5, { part: `oese${side}`, mat: 'leather', ink: 0.28 });
      break;
    case 'claws':
      // Drei gebogene Klingen am Handrücken.
      for (const o of [-1.5, 0, 1.5]) {
        const points = ([[0, 0], [4.4, 0.9], [8.4, -0.1]] as const).map(([d, up]): BodyPoint => [hand[0] + d * Math.cos(tilt * 0.5) + 0.6, hand[1] + o * 1.1, hand[2] + (working ? 0.6 : -0.6) + up + o * 0.3 - d * Math.sin(working ? tilt * 0.6 : 0.9)]);
        figure.tube(points, [0.72, 0.6, 0.1], '#ffe2a4', 0.8, { part: `klaue${side}${o}`, mat: 'shell', ink: 0.32 });
      }
      figure.limb([hand[0] - 1, hand[1], hand[2] + 0.5], [hand[0] + 0.6, hand[1], hand[2] + 0.5], 1.7, 1.85, outfit.armor ?? '#8a4a24', 0.6, { part: `platte${side}`, mat: 'metal' });
      break;
    case 'crossbow': {
      // In Ruhe schräg vor dem Körper, beim Zielen waagerecht. `tilt` hebt sie beim Rückstoß.
      const rise = working ? tilt * 0.8 : 0.75;
      const bolt = (d: number, aside = 0, up = 0): BodyPoint => [hand[0] + Math.cos(rise) * d, hand[1] + aside, hand[2] + 0.6 + Math.sin(rise) * d + up];
      const loose = working && tilt > 0.1;
      figure.tube([bolt(6.4, -7.2, 0.4), bolt(loose ? 6.2 : 2, 0, 0.8), bolt(6.4, 7.2, 0.4)], [0.16], '#fff3dc', 0.8, { part: 'sehne', ink: 0.1, soft: 0.05 });
      figure.limb(bolt(-5), bolt(-1), 1.3, 0.9, '#a8703f', 0.6, { part: 'kolben', mat: 'wood', soft: 0.4 });
      figure.limb(bolt(-1), bolt(9), 0.9, 0.8, '#a8703f', 0.6, { part: 'kolben', mat: 'wood', soft: 0.4 });
      figure.tube([bolt(6, -7.6), bolt(7.8, -5), bolt(8.8, -1.4), bolt(8.8, 1.4), bolt(7.8, 5), bolt(6, 7.6)], [0.34, 0.62, 0.8, 0.8, 0.62, 0.34], trim, 0.8, { ...METAL, part: 'wurfarm' });
      if (!loose) {
        figure.limb(bolt(2, 0, 1.1), bolt(10, 0, 1.1), 0.24, 0.24, '#7a4a2c', 0.9, { part: 'bolzen', mat: 'wood', ink: 0.22 });
        plate(figure, [bolt(12, 0, 1.1), bolt(9.8, 0.8, 1.1), bolt(9.8, -0.8, 1.1)], STEEL, 1.2, { ink: 0.24 });
      }
      break;
    }
    case 'torch':
      shaft(grip, -3, 7, '#8a5a38', 0.84);
      figure.limb(along(grip, 6.4), along(grip, 8), 1.4, 1.7, '#4a3230', 0.3, { part: 'fackelkopf', mat: 'cloth' });
      figure.mark(along(grip, 8.4), (x, y) => flame(ctx, x, y - 0.6, 1.2), 1.6);
      break;
    case 'bomb':
      figure.ball([hand[0] + 1, hand[1], hand[2]], 3.3, '#45435a', 0.5, { part: 'bombe', mat: 'metal' });
      figure.limb([hand[0] + 1, hand[1], hand[2] + 3.2], [hand[0] + 1, hand[1], hand[2] + 4], 1, 1, '#8c97a8', 0.6, { ...METAL, part: 'hals2' });
      figure.mark([hand[0] + 1, hand[1], hand[2] + 4.6], (x, y) => { scratch(ctx, [[x, y], [x + 0.6, y - 1.6], [x + 2.2, y - 2.6]], '#efe0b8', 0.7); spark(ctx, x + 2.4, y - 2.9, 1.9); }, 1.6);
      break;
    case 'rod':
      shaft(grip, -9, 13, '#8a5a34', 0.78);
      for (const turn of [-1, 1]) figure.tube(face(grip, [[10.6, turn * 0.7], [12.4, turn * 2.8], [14.8, turn * 2.9], [16.4, turn * 1.2]]), [0.5, 0.56, 0.46, 0.12], trim, 0.5, { ...METAL, part: `fassung${turn}`, ink: 0.3 });
      figure.mark(along(grip, 15), (x, y) => {
        const r = working && tilt > 0.5 ? 3.1 : 2.4;
        halo(ctx, x, y, r * 2.4, outfit.glow ?? '#7fe3ff');
        if (outfit.hat === 'blossom') flower(ctx, x, y, r, outfit.hatColor);
        else gem(ctx, x, y, r, outfit.glow ?? '#7fe3ff');
      }, 1.2);
      break;
    case 'orb':
      figure.mark([hand[0] + 2, 0, hand[2] + 2.6], (x, y) => {
        const r = working && tilt > 0.4 ? 3.8 : 3;
        halo(ctx, x, y, r * 2, outfit.glow ?? '#ffc34a');
        gleam(ctx, x, y, r, r, outfit.glow ?? '#ffc34a', true);
      }, 2.6);
      break;
    case 'potion':
      // Im Wurf ist die Hand nach dem Loslassen kurz leer.
      if (working && tilt > 0.7) break;
      figure.mark(hand, (x, y) => {
        fillPlate(ctx, [[x - 0.9, y - 4.6], [x + 0.9, y - 4.6], [x + 0.9, y - 0.8], [x - 0.9, y - 0.8]], '#dff2ea');
        gleam(ctx, x, y + 1.4, 3.3, 3.1, mix(outfit.glow ?? '#7ee08a', '#ffffff', 0.1), true);
        scratch(ctx, [[x - 2.6, y + 0.1], [x + 2.6, y + 0.1]], 'rgba(255,255,255,0.6)', 0.4);
        fillPlate(ctx, [[x - 1.1, y - 6], [x + 1.1, y - 6], [x + 0.9, y - 4.4], [x - 0.9, y - 4.4]], '#a8703f', { ink: 0.28 });
      }, 1.8);
      break;
    case 'flame':
      // Der Feueratem beginnt am Mund, die Hände bleiben frei.
      if (working && tilt > 0.5) figure.mark([hand[0] + 3.4, 0, hand[2] + 1.6], (x, y) => { halo(ctx, x, y, 9, '#ff9d2e'); flame(ctx, x, y + 1, 1 + tilt * 0.4); }, 3.4);
      break;
    default:
      break;
  }
}

/** Funken einer brennenden Lunte. */
export function spark(ctx: Ctx, x: number, y: number, r: number): void {
  halo(ctx, x, y, r * 1.8, '#ffb347');
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    scratch(ctx, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r]], '#ffd36b', 0.4);
  }
  ctx.fillStyle = '#fff8d8';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Weicher Lichtschein. */
export function halo(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const [red, green, blue] = rgb(color);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(${red},${green},${blue},0.5)`);
  glow.addColorStop(1, `rgba(${red},${green},${blue},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

