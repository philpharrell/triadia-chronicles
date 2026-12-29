import { rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import type { Outfit, Tool } from './outfits';
import { fillPlate, gleam, plate, scratch } from './plate';
import type { BodyPoint, Fabric, Figure } from './skeleton';
import { drawWeapon } from './weapons';

const STEEL = '#aeb9c8';
const BRASS = '#e0ab45';
const METAL: Fabric = { mat: 'metal', soft: 0.25 };

/** Stiellänge vor und hinter der Hand, Farbe und halbe Dicke. */
const SHAFT: Partial<Record<Tool, readonly [number, number, string, number]>> = {
  axe: [11, 5, '#a86f42', 0.74], pick: [11, 5, '#a86f42', 0.74], hammer: [7.6, 3, '#a86f42', 0.76], spear: [14, 8, '#b07c4e', 0.62],
  hoe: [10.4, 5.4, '#a86f42', 0.7], staff: [13, 8, '#b98a4e', 0.76], club: [7, 2, '#7a4a30', 0.9], flag: [15, 5, '#8f5f3b', 0.66], crowbar: [8, 3, '#6d7688', 0.66],
  dipper: [9, 5, '#b07c4e', 0.66],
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
  const fore = thrust ? 6 : shaft?.[0] ?? 0;
  if (shaft) {
    const [, back, color, r] = shaft;
    const metal = tool === 'crowbar';
    figure.limb(along(thrust ? -13 : -back), along(fore), r * 1.06, tool === 'club' ? r * 1.7 : r * 0.92, color, 0.1, {
      part: `stiel${side}`, mat: metal ? 'metal' : 'wood', ink: 0.34,
      // Der Knüppel trägt zwei Metallringe.
      decal: tool === 'club' ? (pf, _, up) => {
        const d = (pf - f) * Math.sin(tilt) + (up - z) * Math.cos(tilt);
        return Math.abs(d - 3.2) < 0.4 || Math.abs(d - 5.8) < 0.4 ? { color: rgb(trim), mat: 'metal' } : null;
      } : undefined,
    });
    // Lederwicklung unter der Hand.
    if (!metal && tool !== 'flag') figure.limb(along(-1.8), along(1.6), r * 1.22, r * 1.22, '#6d432b', 0.12, { part: `griff${side}`, mat: 'leather', ink: 0.26 });
  }
  /** Wie breit der Kopf auf dem Bild wird, wenn er sich zu dieser Seite dreht. */
  const spread = (turn: number): number => {
    const [ox, oy] = figure.screen(along(0));
    const [ux, uy] = figure.screen(along(1));
    const [vx, vy] = figure.screen(along(0, 0.82, 0.6 * turn));
    return Math.abs((ux - ox) * (vy - oy) - (uy - oy) * (vx - ox));
  };
  const open = spread(-1) > spread(1) + 0.01 ? -1 : 1;
  /** Punkt am Kopf: Abstand zum Stielende und nach vorn. Leicht zur offenen Seite gedreht bleibt er aus jeder Richtung lesbar. */
  const at = (d: number, front: number): BodyPoint => along(fore + d, front * 0.82, front * 0.6 * open);
  const shape = (points: readonly (readonly [number, number])[]): BodyPoint[] => points.map(([d, front]) => at(d, front));
  const head: Fabric = { ...METAL, part: 'werkzeug' };
  switch (tool) {
    case 'axe':
      // Dunkle Rückseite gibt dem Blatt Dicke, davor die Wange mit breit geschliffener Schneide.
      plate(figure, AXE.map(([d, front]) => along(fore + d - 0.3, front * 0.82 - 0.2, front * 0.6 * open - 0.5 * open)), '#59627a', -0.6);
      plate(figure, shape(AXE), STEEL, 0.7, { shine: 0.34 }, (pen, spots) => bevel(pen, spots.slice(4, 12), spots[13] ?? [0, 0]));
      figure.limb(at(-2.5, 0), at(0.9, 0), 1.16, 1.08, '#6d7688', 0.72, { ...METAL, part: 'oese' });
      figure.ball(at(1.1, 0), 0.66, '#c79058', 0.74, { part: 'keil', mat: 'wood', ink: 0.24 });
      break;
    case 'pick':
      figure.tube(shape([[-3.8, -6.8], [-1, -3.6], [0.1, 0], [-1, 3.6], [-3.8, 6.8]]), [0.24, 0.92, 1.2, 0.92, 0.24], STEEL, 0.5, head);
      figure.limb(at(-1.4, 0), at(1, 0), 1.22, 1.22, '#6d7688', 0.7, { ...METAL, part: 'oese' });
      break;
    case 'hammer':
      // Bahn vorn, Finne hinten, dazwischen das Auge für den Stiel.
      plate(figure, shape([[-2.1, 4.6], [-2.1, 2.5], [-1.6, 2.2], [-1.7, 1.3], [-2, 1.1], [-2, -1.4], [-1.6, -2.2], [-1.2, -5.2], [-0.5, -5.2], [0.5, -2.2], [1.1, -1.4], [1.1, 1.1], [0.8, 1.3], [0.9, 2.2], [1.4, 2.5], [1.4, 4.6]]), STEEL, 1.5, { shine: 0.42 }, (pen, spots) => {
        const [a, b, , , e, , , , , , , l, , , o, p] = spots;
        if (a && p) scratch(pen, [a, p], '#eef3f9', 0.5);
        if (b && o) scratch(pen, [b, o], 'rgba(60,66,84,0.6)', 0.36);
        if (e && l) scratch(pen, [e, l], 'rgba(60,66,84,0.6)', 0.36);
      });
      figure.ball(at(1.3, 0), 0.7, '#a86f42', 0.3, { part: 'keil', mat: 'wood', ink: 0.26 });
      break;
    case 'spear':
      plate(figure, shape([[-0.6, 0], [0.6, -1.9], [2.4, -1.5], [6, 0], [2.4, 1.5], [0.6, 1.9]]), STEEL, 0.6, {}, (pen, spots) => {
        const [root, , , tip] = spots;
        if (root && tip) scratch(pen, [root, tip], '#f6fafd', 0.55);
      });
      figure.limb(along(fore - 1.9), along(fore - 0.2), 0.98, 0.98, trim, 0.5, { part: 'wicklung', mat: 'cloth', ink: 0.26 });
      break;
    case 'hoe':
      rake(figure, (d, front, aside) => along(fore + d, front, aside), open);
      break;
    case 'staff':
      figure.tube([along(fore - 1, -1.8, 0), along(fore + 1.4, -2.4, 0), along(fore + 3.2, -0.6, 0), along(fore + 2.6, 1.6, 0)], [0.6, 0.62, 0.5, 0.2], trim, 0.4, head);
      figure.mark(along(fore + 0.8), (x, y) => gleam(ctx, x, y, 1.5, 1.6, '#ffd96a', true), 1.2);
      break;
    case 'flag':
      figure.ball(along(fore + 0.6), 0.9, trim, 0.4, { mat: 'metal', part: 'knauf', ink: 0.28 });
      figure.sheet([along(fore - 0.4), along(fore - 0.8, 4, 3), along(fore - 3, 8, 6), along(fore - 5.6)], () => {
        const [x, y] = figure.screen(along(fore - 0.2));
        const wave = Math.sin(tilt * 9) * 1.1;
        fillPlate(ctx, [[x, y], [x + 3, y - 0.4 + wave], [x + 6, y + 1 - wave], [x + 9.4, y + 1.2 + wave], [x + 7.4, y + 3.2], [x + 9, y + 5.6 + wave], [x + 5.6, y + 5.8 - wave], [x + 2.8, y + 5.4 + wave], [x, y + 6]], '#d86f35');
        dab(ctx, x + 3.8, y + 2.9, 1.5, 1.5, 0, trim);
      }, 0.6);
      break;
    case 'crowbar':
      figure.tube(shape([[0, 0], [1.4, 1], [1.2, 2.8], [-0.6, 3.8]]), [0.66, 0.66, 0.6, 0.3], '#8f98a8', 0.3, head);
      break;
    case 'dipper':
      // Honiglöffel mit Rillen, von dem es golden tropft.
      for (const d of [-2.4, -0.8, 0.8, 2.4]) {
        const r = 2.3 - Math.abs(d) * 0.32;
        figure.limb(along(fore + d - 0.12), along(fore + d + 0.12), r, r, '#ffb52e', 0.3 + d * 0.02, { part: `rille${d}`, mat: 'shell', flat: 0.62, ink: 0.3 });
      }
      figure.mark(along(fore), (x, y) => { gleam(ctx, x + 1, y + 4.6, 0.8, 1.2, '#ffc23a', true); scratch(ctx, [[x + 1, y + 1], [x + 1, y + 3.8]], '#ffb52e', 0.7); }, 1.6);
      break;
    case 'bow':
      bow(figure, hand, working ? tilt : 0, working);
      break;
    case 'none':
    case 'club':
      break;
    default:
      if (!drawHandheld(figure, ctx, outfit, hand, working)) drawWeapon(figure, ctx, outfit, hand, tilt, working, side);
  }
}

/** Umriss des Axtblatts: Abstand zum Stielende und nach vorn. Punkte 4 bis 11 sind die gebogene Schneide. */
const AXE: readonly (readonly [number, number])[] = [
  [-1.9, -1.5], [0.7, -1.5], [0.9, 1.1], [1.7, 3.4],
  [3, 5.4], [2, 6.4], [0.7, 7.1], [-0.8, 7.4], [-2.3, 7.2], [-3.7, 6.5], [-4.9, 5.4], [-5.2, 4.7],
  [-3.4, 3.2], [-2.3, 1.1],
];

/** Heller Schliff entlang der Schneide, gemessen zum Auge des Blatts hin. */
function bevel(ctx: Ctx, edge: readonly (readonly [number, number])[], eye: readonly [number, number]): void {
  const inner = edge.map(([x, y]): [number, number] => [x + (eye[0] - x) * 0.24, y + (eye[1] - y) * 0.24]);
  fillPlate(ctx, [...edge, ...[...inner].reverse()], '#e6edf5', { ink: 0, shine: 0.36 });
  scratch(ctx, inner, 'rgba(70,78,98,0.7)', 0.34);
  scratch(ctx, edge, '#ffffff', 0.36);
}

/** Rechen mit breitem Holzbalken und langen, gebogenen Zinken. Der Balken dreht sich zur offenen Seite, damit man ihn immer in voller Breite sieht. */
function rake(figure: Figure, at: (d: number, front: number, aside: number) => BodyPoint, open: number): void {
  const across = (u: number, d: number, front: number): BodyPoint => at(d, u * 0.5 + front, u * 0.86 * open + front * 0.3 * open);
  for (const side of [-1, 1]) figure.limb(at(-3.6, 0, 0), across(side * 2.6, 0, 0), 0.34, 0.34, '#8f5a34', 0.2, { part: `strebe${side}`, mat: 'wood', ink: 0.26 });
  for (let i = 0; i < 6; i += 1) {
    const u = (i - 2.5) * 1.9;
    figure.tube([across(u, 0.2, 0), across(u, -0.5, 1.9), across(u, -2.7, 2.9)], [0.46, 0.42, 0.2], '#8d97a9', 0.5, { ...METAL, part: `zinke${i}`, ink: 0.26 });
  }
  figure.limb(across(-5.6, 0.2, 0), across(5.6, 0.2, 0), 0.82, 0.82, '#c08550', 0.6, { part: 'balken', mat: 'wood', ink: 0.32 });
}

/** Buch, Zettel, Krug, Fernrohr und Geldbeutel. */
function drawHandheld(figure: Figure, ctx: Ctx, { tool }: Outfit, hand: BodyPoint, working: boolean): boolean {
  const [f, s, z] = hand;
  switch (tool) {
    case 'book':
      figure.mark(hand, (x, y) => {
        fillPlate(ctx, [[x - 3.4, y - 3.6], [x + 3.4, y - 4.2], [x + 3.4, y + 1.8], [x - 3.4, y + 2.4]], '#9c3f3c');
        fillPlate(ctx, [[x - 3, y + 1.4], [x + 3.2, y + 0.8], [x + 3.2, y + 2], [x - 3, y + 2.6]], '#f7ecd2', { ink: 0.2 });
        scratch(ctx, [[x - 2.2, y - 3.6], [x - 2.2, y + 1.4]], '#6d2524', 0.5);
        scratch(ctx, [[x - 0.8, y - 2.4], [x + 2.4, y - 2.7], [x + 2.4, y - 0.4], [x - 0.8, y - 0.1], [x - 0.8, y - 2.4]], BRASS, 0.4);
        dab(ctx, x + 0.8, y - 1.4, 0.62, 0.62, 0, BRASS);
      }, 3.4);
      return true;
    case 'paper':
      figure.mark(hand, (x, y) => {
        fillPlate(ctx, [[x - 2.4, y - 4], [x + 2.8, y - 4.5], [x + 3.1, y + 1.8], [x - 2.1, y + 2.3]], '#fbf2dc', { shine: 0.1 });
        for (const o of [-2.6, -1.4, -0.2, 1]) scratch(ctx, [[x - 1.3, y + o], [x + (o > 0.5 ? 0.6 : 1.9), y + o - 0.25]], 'rgba(92,72,62,0.8)', 0.36);
        dab(ctx, x + 1.9, y + 1, 0.7, 0.7, 0, '#c23c34');
      }, 3.4);
      return true;
    case 'mug':
      figure.limb([f + 1, s, z - 1.2], [f + 1, s, z + 1.4], 1.7, 1.75, '#b0713a', 0.6, { part: 'krug', mat: 'wood', soft: 0.2, decal: (_, __, up) => (Math.abs(up - z + 0.9) < 0.3 || Math.abs(up - z - 1.2) < 0.3 ? { color: rgb('#8c97a8'), mat: 'metal' } : null) });
      figure.mark([f + 1, s, z + 3], (x, y) => { for (const [dx, dy, r] of [[-1.1, 0.1, 1], [0.9, 0, 1.1], [0, -0.6, 1.2], [-1.6, 1, 0.6]] as const) gleam(ctx, x + dx, y + dy, r, r * 0.8, '#fff4da'); }, 2);
      return true;
    case 'spyglass': {
      // Am Gürtel zeigt es schräg nach oben, beim Ausschau halten waagerecht vom Auge weg.
      const at = (d: number): BodyPoint => working ? [f + d, s + d * 0.1, z + 0.4 + d * 0.06] : [f + d * 0.72, s + d * 0.3, z + d * 0.62];
      figure.limb(at(-1.4), at(3), 0.8, 0.9, '#8a5230', 0.8, { part: 'rohr1', mat: 'leather' });
      figure.limb(at(3), at(5.8), 1.15, 1.2, '#e6b450', 0.8, { part: 'rohr2', mat: 'metal' });
      figure.limb(at(5.8), at(8.8), 1.4, 1.5, '#8a5230', 0.8, { part: 'rohr3', mat: 'leather' });
      figure.limb(at(8.7), at(9.1), 1.66, 1.66, '#e6b450', 0.8, { part: 'rohr4', mat: 'metal' });
      if (figure.toward(1, 0.1) > 0.1) figure.mark(at(9.6), (x, y) => gleam(ctx, x, y, 1, 1.15, '#a9dcec'), 1.8);
      return true;
    }
    case 'purse': {
      const bag: Fabric = { part: 'beutel2', mat: 'leather', soft: 0.5, decal: (pf, ps, up) => (up > z - 0.9 && up < z - 0.3 ? { color: rgb('#8a3f28'), mat: 'cloth' } : pf > f && Math.hypot(ps - s, up - z + 2.6) < 0.8 ? { color: rgb(BRASS), mat: 'metal' } : null) };
      figure.limb([f + 0.6, s, z - 2.8], [f + 0.6, s, z - 1.8], 2.3, 1.7, '#c08a48', 0.6, bag);
      figure.limb([f + 0.6, s, z - 0.6], [f + 0.6, s, z + 0.5], 0.8, 1.3, '#c08a48', 0.6, bag);
      return true;
    }
    default:
      return false;
  }
}

/** Langbogen in der Ebene aus Blickrichtung und Höhe. `draw` 0 bis 1 spannt die Sehne. */
function bow(figure: Figure, [f, s, z]: BodyPoint, draw: number, working: boolean): void {
  const lean = working ? 0 : 0.5;
  const at = (up: number, front: number): BodyPoint => [f + front + up * lean * 0.5, s + (working ? 0 : up * 0.12), z + up];
  const string: Fabric = { part: 'sehne', ink: 0.1, soft: 0.05 };
  const notch = at(0, -3.4 - draw * 5.6);
  figure.tube([at(-9.6, -3.4), notch, at(9.6, -3.4)], [0.16], '#fff3dc', 0.2, string);
  figure.tube([at(-10, -4), at(-9, -2.6), at(-6.4, -0.4), at(-3.2, 0.7), at(0, 0.2), at(3.2, 0.7), at(6.4, -0.4), at(9, -2.6), at(10, -4)], [0.3, 0.46, 0.66, 0.78, 0.74, 0.78, 0.66, 0.46, 0.3], '#b9753c', 0.3, { part: 'bogen', mat: 'wood', soft: 0.2, ink: 0.32 });
  figure.limb(at(-1.5, 0.3), at(1.5, 0.3), 0.98, 0.98, BRASS, 0.4, { part: 'bogengriff', mat: 'leather', ink: 0.26 });
  if (!working || draw <= 0.08) return;
  figure.limb(notch, at(0, 5.6), 0.26, 0.26, '#8a5a38', 0.6, { part: 'pfeil', mat: 'wood', ink: 0.24 });
  plate(figure, [at(0, 8.2), at(1, 5.6), at(-1, 5.6)], STEEL, 0.8, { ink: 0.26 });
  plate(figure, [notch, at(0.9, -2.6 - draw * 5.6), at(0.2, -0.9 - draw * 5.6), at(-0.9, -2.6 - draw * 5.6)], '#f7e9cc', 0.7, { ink: 0.2 });
}

