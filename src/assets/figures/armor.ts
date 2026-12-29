import { mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { Outfit } from './outfits';
import { gleam, scratch } from './plate';
import type { Patch } from './relief';
import type { Rig } from './rig';
import type { BodyPoint, Fabric, Figure } from './skeleton';
import { halo, spark } from './weapons';

/** Brustpanzer mit Grat und Rand, dazu geschichtete Schulterplatten über der gewöhnlichen Kleidung. */
export function drawArmor({ figure, outfit, build, hip, chest: [chestF, chestZ] }: Rig): void {
  const { armor, trim } = outfit;
  if (!armor) return;
  const { belly, chest, armWidth } = build;
  const edge: Patch = { color: rgb(trim), mat: 'metal' };
  const ridge: Patch = { color: mix(armor, '#ffffff', 0.32), mat: 'metal', plain: true };
  const top = chestZ - hip;
  figure.limb([0.3, 0, hip + 3], [chestF + 0.3, 0, chestZ - chest * 0.5], belly * 0.99, chest * 0.98, armor, 0.35, {
    part: 'panzer', mat: 'metal', soft: 0.6, decal: (f, s, z) => {
      const up = z - hip;
      if (up > top - 1 || up < 2.1) return edge;
      return f > chestF && Math.abs(s) < 0.24 ? ridge : null;
    },
  });
  figure.loop([0.2, 0, hip + 1.7], belly * 0.94, belly * 0.96, 0.78, '#4a2f26', 0.6, { part: 'guertel2', mat: 'leather', decal: (f, s) => (f > 0 && Math.abs(s) < 1 ? edge : null) });
  for (const side of [-1, 1]) {
    const s = side * (chest + armWidth * 0.4);
    figure.ball([chestF, s, chestZ - 0.7], armWidth * 1.2 + 0.7, armor, 1, { part: `platte${side}`, mat: 'metal', decal: (_, __, z) => (z < chestZ - armWidth * 0.8 - 0.7 ? edge : null) });
    figure.limb([chestF, s + side * 0.5, chestZ - 2.6], [chestF, s + side * 0.7, chestZ - 3], armWidth * 0.9 + 0.55, armWidth * 0.8 + 0.5, mix(armor, '#2a1c2e', 0.16), 0.6, { part: `platte2${side}`, mat: 'metal' });
  }
}

/** Pulverfass, Glasbrenner oder Glutkessel auf dem Rücken. */
export function drawBackpack(figure: Figure, ctx: Ctx, outfit: Outfit, { hip, chest, width, lean }: { hip: number; chest: number; width: number; lean: number }): void {
  const back = -width - 2.6 + lean * 0.5;
  const at = (up: number, r = 0): BodyPoint => [back - r, 0, up];
  switch (outfit.gear) {
    case 'powder': {
      straps(figure, { hip, chest, width, lean });
      const hoop: Patch = { color: rgb('#6d7688'), mat: 'metal' };
      figure.limb(at(hip + 0.8), at(chest + 0.4, 0.4), 3.1, 3.1, '#a5683a', 0, { part: 'fass', mat: 'wood', soft: 0.3, decal: (_, __, z) => (Math.abs(z - hip - 1.2) < 0.55 || Math.abs(z - chest + 0.2) < 0.55 ? hoop : null) });
      figure.mark(at(chest + 3.6, 0.4), (x, y) => { scratch(ctx, [[x, y + 1], [x + 1.4, y - 2.6], [x + 3, y - 3.4]], '#efe0b8', 0.8); spark(ctx, x + 3.2, y - 3.6, 2.2); }, 1.4);
      break;
    }
    case 'still':
      // Kupferkessel mit Glaskolben, in dem es leuchtet.
      straps(figure, { hip, chest, width, lean });
      figure.limb(at(hip + 0.8), at(hip + 2.6, 0.2), 3.3, 3.1, '#c9743a', 0, { part: 'kessel', mat: 'metal' });
      figure.mark(at(chest + 1, 0.4), (x, y) => {
        halo(ctx, x, y, 7, outfit.glow ?? '#7ee08a');
        gleam(ctx, x, y, 3.5, 3.7, '#dff2ea');
        gleam(ctx, x, y + 0.9, 3.1, 2.5, outfit.glow ?? '#7ee08a', true);
        scratch(ctx, [[x, y - 3.8], [x + 0.6, y - 6.8], [x + 4.2, y - 6.4], [x + 4.8, y - 3]], '#6d3a22', 1.7);
        scratch(ctx, [[x, y - 3.8], [x + 0.6, y - 6.8], [x + 4.2, y - 6.4], [x + 4.8, y - 3]], '#e0935a', 0.9);
      }, 2);
      break;
    case 'ember': {
      straps(figure, { hip, chest, width, lean });
      const ember: Patch = { color: rgb('#ff9a3a'), mat: 'plain' };
      figure.limb(at(hip + 1), at(chest - 1.6, 0.2), 2.9, 3.4, '#6b3a26', 0, { part: 'glut', mat: 'metal', decal: (_, s, z) => (Math.abs(z - (hip + chest) / 2) < 0.8 && Math.abs((s + 9.6) % 2.4 - 1.2) < 0.55 ? ember : null) });
      figure.mark(at(chest + 1.4, 0.2), (x, y) => {
        halo(ctx, x, y - 0.6, 6, '#ff8a2a');
        gleam(ctx, x, y, 3, 1.5, '#ff8a2a', true);
        for (const [dx, dy, r] of [[-1.6, -2.8, 0.6], [1.2, -4, 0.46], [0.2, -5.6, 0.34]] as const) gleam(ctx, x + dx, y + dy, r, r, '#ffc74a', true);
      }, 2);
      break;
    }
    default:
      break;
  }
}

/** Zwei Tragriemen von der Schulter bis unter den Arm, eng am Körper. */
export function straps(figure: Figure, { hip, chest, width, lean }: { hip: number; chest: number; width: number; lean: number }): void {
  const fabric: Fabric = { mat: 'leather', ink: 0.24, soft: 0.2 };
  for (const side of [-1, 1]) {
    const s = side * width * 0.6;
    figure.tube([
      [-width * 0.72 + lean * 0.5, s, chest - 1], [lean * 0.6, s, chest + 0.1], [width * 0.7 + lean * 0.6, s, chest - 1.5], [width * 0.84 + lean * 0.4, s * 1.1, (chest + hip) / 2 + 1], [width * 0.4, side * width * 0.96, hip + 3],
    ], [0.5], '#6d432c', 0.35, { ...fabric, part: `riemen${side}` });
  }
}
