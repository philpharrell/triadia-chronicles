import { honeyJar } from '../kit/honey';
import { mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import { drawBackpack, straps } from './armor';
import type { Gear, Outfit } from './outfits';
import { fillPlate, scratch } from './plate';
import type { Patch } from './relief';
import type { BodyPoint, Fabric, Figure } from './skeleton';

const DARK_WOOD = '#9a6a42';

/** Tragegestell, Schürze, Köcher, Korb oder Umhang. `hip` und `chest` sind Höhen, `lean` das Vorbeugen am Brustkorb. */
export function drawGear(figure: Figure, ctx: Ctx, gear: Gear, outfit: Outfit, body: { hip: number; chest: number; belly: number; width: number; lean: number; swing: number }): void {
  const { hip, chest, belly, width, lean, swing } = body;
  switch (gear) {
    case 'frame': {
      // Tragegestell: zwei Holme, geflochtene Sprossen und eine zusammengerollte Decke.
      const back = -width - 2 + lean * 0.6;
      const at = (s: number, z: number): BodyPoint => [back - (chest - z) * 0.04, s, z];
      const wood: Fabric = { mat: 'wood', ink: 0.3, soft: 0.2 };
      for (const side of [-1, 1]) figure.limb(at(side * 3.2, hip - 1.4), at(side * 3.5, chest + 5.4), 0.6, 0.52, '#b9824f', 0, { ...wood, part: `holm${side}` });
      for (const z of [hip + 1.2, hip + 4.4, chest + 0.4, chest + 3.6]) figure.limb(at(-3.4, z), at(3.4, z), 0.44, 0.44, DARK_WOOD, 0.05, { ...wood, part: `sprosse${z}` });
      const band: Patch = { color: rgb('#7a4a30'), mat: 'leather' };
      figure.limb([back - 1.3, -3, hip + 0.9], [back - 1.3, 3, hip + 0.9], 1.6, 1.6, '#d8c08e', 0.1, { part: 'rolle', mat: 'cloth', decal: (_, s) => (Math.abs(Math.abs(s) - 2) < 0.42 ? band : null) });
      straps(figure, body);
      break;
    }
    case 'apron': {
      // Schwere Lederschürze mit Tasche und Naht, unten schwingt sie mit.
      const leather = outfit.cloth === '#f3e4c8' ? '#c4503d' : '#96613a';
      const pocket: Patch = { color: mix(leather, '#3a2018', 0.2), mat: 'leather' };
      const stitch: Patch = { color: mix(leather, '#ffe6b8', 0.55), mat: 'plain', plain: true };
      const patch = (_: number, s: number, z: number): Patch | null => {
        const wide = Math.abs(s);
        if (Math.abs(z - hip - 0.4) < 1.3 && wide < 1.7) return z > hip + 1.4 ? stitch : pocket;
        return wide > 2.5 && wide < 2.72 && (z * 1.3) % 1 < 0.55 ? stitch : null;
      };
      const cloth: Fabric = { part: 'schuerze', mat: 'leather', soft: 0.7, decal: patch };
      const depth = belly * 0.5;
      const half = belly * 0.36;
      for (const side of [-1, 1]) {
        figure.limb([depth + 0.5, side * half, hip + 1], [depth + 0.9 + swing * side * 0.9, side * half * 1.25, hip - 2.8], belly * 0.42, belly * 0.32, leather, 0.3, cloth);
        figure.limb([depth * 0.9, side * half * 0.9, hip + 1], [depth * 0.6 + lean * 0.4, side * half * 0.7, hip + 4.4], belly * 0.46, belly * 0.4, leather, 0.3, cloth);
      }
      figure.loop([0.2, 0, hip + 2.4], belly * 0.98, belly * 0.98, 0.5, '#5d3a28', 0.5, { part: 'band', mat: 'leather', ink: 0.26 });
      break;
    }
    case 'quiver': {
      const [low, high]: [BodyPoint, BodyPoint] = [[-width - 0.8, 2, hip + 2], [-width - 1.5 + lean * 0.6, -1.7, chest + 1.6]];
      const trim: Patch = { color: rgb('#d9ab42'), mat: 'metal' };
      figure.limb(low, high, 1.35, 1.7, '#85522f', 0, { part: 'koecher', mat: 'leather', soft: 0.2, decal: (_, __, z) => (z > chest + 0.9 || z < hip + 2.2 ? trim : null) });
      for (const [i, ds, color] of [[0, -0.9, '#d8573f'], [1, 0.1, '#fff3d8'], [2, 0.9, '#d8573f'], [3, 0, '#6fae4c']] as const) {
        const foot: BodyPoint = [high[0] - 0.2 + i * 0.16, high[1] + ds, chest + 2];
        const tip: BodyPoint = [high[0] - 0.8 + i * 0.3, high[1] - 0.7 + ds * 1.5, chest + 6.2 + (i % 2) * 0.7];
        figure.limb(foot, tip, 0.2, 0.2, '#6b4630', 0, { part: `pfeil${i}`, ink: 0.2 });
        figure.tube([[foot[0] + (tip[0] - foot[0]) * 0.45, foot[1] + (tip[1] - foot[1]) * 0.45, foot[2] + (tip[2] - foot[2]) * 0.45], tip], [0.72, 0.5], color, 0.1, { part: `feder${i}`, mat: 'leaf', ink: 0.26 });
      }
      figure.tube([[-width * 0.8 + lean * 0.5, -width * 0.7, chest - 0.4], [width * 0.4 + lean * 0.6, -width * 0.66, chest + 0.1], [width * 0.95 + lean * 0.5, 0, (chest + hip) / 2 + 1.4], [width * 0.4, width * 0.9, hip + 3]], [0.46], '#5d3a28', 0.3, { part: 'koecherriemen', mat: 'leather', ink: 0.24 });
      break;
    }
    case 'basket': {
      // Geflochtene Kiepe voller Ernte.
      const back = -width - 1.9;
      const dark: Patch = { color: rgb('#8f5f30'), mat: 'wood', plain: true };
      const rim: Patch = { color: rgb('#d9a866'), mat: 'wood' };
      figure.limb([back, 0, hip + 1.6], [back - 0.5 + lean * 0.5, 0, chest - 0.8], 2.5, 3.1, '#bd8748', 0, {
        part: 'korb', mat: 'wood', soft: 0.4, decal: (f, s, z) => {
          if (z > chest + 0.5) return rim;
          const turn = Math.atan2(s, f - back) * 3.4;
          return ((Math.floor(z * 0.9) % 2 === 0 ? turn : turn + 0.5) + 20) % 1 < 0.42 || (z * 0.9) % 1 < 0.2 ? dark : null;
        },
      });
      for (const [f, s, r, color] of [[-0.6, -1.5, 1.3, '#d8503c'], [0.4, 0.4, 1.45, '#8cc85c'], [-1.2, 1.4, 1.25, '#e0a13c'], [-1.8, -0.2, 1.2, '#6fae4c']] as const) figure.ball([back - 0.4 + f + lean * 0.5, s, chest + 1.7], r, color, 0.1, { part: `ernte${s}`, mat: 'shell', ink: 0.3 });
      straps(figure, body);
      break;
    }
    case 'pack': {
      // Hoher Reiserucksack mit Schlafrolle, Seitentasche und Kochtopf.
      const back = -width - 2.2 + lean * 0.5;
      const flap: Patch = { color: rgb('#7f5230'), mat: 'leather' };
      const buckle: Patch = { color: rgb('#e0ab45'), mat: 'metal' };
      figure.limb([back, 0, hip + 1.8], [back - 0.3, 0, chest + 1], 3.3, 3.1, '#a8764a', 0, { part: 'rucksack', mat: 'cloth', soft: 0.5, decal: (_, s, z) => (z > chest - 0.6 ? flap : Math.abs(Math.abs(s) - 1.4) < 0.36 ? (Math.abs(z - chest + 1.8) < 0.5 ? buckle : flap) : null) });
      figure.limb([back - 0.4, -3.6, chest + 4.8], [back - 0.4, 3.6, chest + 4.8], 1.7, 1.7, '#5f8a86', 0, { part: 'schlafrolle', mat: 'cloth', decal: (_, s) => (Math.abs(Math.abs(s) - 2.2) < 0.4 ? flap : null) });
      figure.limb([back - 2.8, 0, hip + 1.2], [back - 2.8, 0, hip + 2.8], 1.7, 1.7, '#c08a55', 0, { part: 'tasche2', mat: 'leather' });
      figure.ball([back - 0.6, 3.7, hip + 2], 1.6, '#7b8496', 0, { part: 'topf', mat: 'metal' });
      straps(figure, body);
      break;
    }
    case 'satchel': {
      // Umhängetasche voller Zeitungen an der linken Hüfte.
      const s = -belly - 0.9;
      figure.tube([[lean * 0.6, width * 0.66, chest + 0.1], [width * 0.92 + lean * 0.5, 0, (chest + hip) / 2 + 1], [0.8, s + 0.4, hip + 1.8]], [0.5], '#5d3a28', 0.4, { part: 'taschenriemen', mat: 'leather', ink: 0.24 });
      figure.limb([-1.2, s, hip + 2], [1.8, s, hip + 2.2], 1.1, 1.1, '#fbf2dc', 0.2, { part: 'zeitungen', mat: 'plain', ink: 0.28, decal: (f) => ((f * 1.4 + 20) % 1 < 0.2 ? { color: rgb('#8a7a68'), mat: 'plain', plain: true } : null) });
      figure.limb([-1.2, s, hip - 0.6], [1.8, s, hip - 0.6], 1.95, 1.95, '#a8743a', 0.4, { part: 'umhaengetasche', mat: 'leather' });
      break;
    }
    case 'cloak': {
      // Umhang in Falten, der im Gehen nach hinten weht.
      const wind = Math.abs(swing) * 1.3;
      const cloth: Fabric = { part: 'umhang', mat: 'cloth', soft: 0.6 };
      const lining = mix(outfit.hatColor, '#ffffff', 0.08);
      for (const s of [-1, -0.34, 0.34, 1]) figure.tube([[-width * 0.6 + lean * 0.55, s * width * 0.8, chest - 0.2], [-width * 0.9 - 1 + lean * 0.3 - wind * 0.4, s * width * 1.12, (chest + hip) / 2], [-width - 1.8 - wind, s * width * 1.36 + swing * 0.5, hip - 3.2]], [1.5, 1.8, 1.75], Math.abs(s) < 0.5 ? outfit.hatColor : lining, -0.3, cloth);
      figure.tube([[-width - 1.8 - wind, -width * 1.36 + swing * 0.5, hip - 4.6], [-width - 2.2 - wind, swing * 0.5, hip - 4.9], [-width - 1.8 - wind, width * 1.36 + swing * 0.5, hip - 4.6]], [0.5], outfit.trim, 0.6, { part: 'umhangsaum', mat: 'cloth', ink: 0.24 });
      figure.tube([[-0.6 + lean * 0.6, -width * 0.8, chest + 0.3], [width * 0.7 + lean * 0.6, 0, chest - 0.3], [-0.6 + lean * 0.6, width * 0.8, chest + 0.3]], [0.66], outfit.hatColor, 0.4, { part: 'kragen2', mat: 'cloth', ink: 0.28 });
      figure.ball([width * 0.86 + lean * 0.7, 0, chest - 0.4], 0.95, outfit.trim, 0.9, { part: 'fibel', mat: 'metal', ink: 0.3 });
      break;
    }
    case 'honey': {
      // Honigglas in einem Tragegestell auf dem Rücken.
      const back = -width - 2.8 + lean * 0.5;
      for (const z of [hip + 2.2, chest]) figure.limb([back + 1.4, -2.8, z], [back + 1.4, 2.8, z], 0.6, 0.6, DARK_WOOD, -0.2, { part: `latte${z}`, mat: 'wood', ink: 0.28 });
      figure.mark([back - 0.4, 0, hip + 2], (x, y) => honeyJar(ctx, x, y, 0.92), 1.4);
      straps(figure, body);
      break;
    }
    case 'shield': {
      // Runder Holzschild mit Goldrand und Wappen am linken Arm.
      const [board, sign] = outfit.crest ?? ['#9a6238', '#6fae4c'];
      figure.mark([1.6, -width - 2.6, hip + 3.4], (x, y) => {
        const turn = Math.max(0.42, Math.abs(figure.toward(0.45, -1)));
        const disc = (r: number, color: string): void => fillPlate(ctx, Array.from({ length: 20 }, (_, i) => [x + Math.cos((i / 20) * Math.PI * 2) * r * turn, y + Math.sin((i / 20) * Math.PI * 2) * r * 1.07] as const), color, { ink: 0.34 });
        disc(5.6, '#dcab42');
        disc(4.5, board);
        for (const o of [-2, 0, 2]) scratch(ctx, [[x + o * turn, y - Math.sqrt(18 - o * o)], [x + o * turn, y + Math.sqrt(18 - o * o)]], 'rgba(40,22,26,0.35)', 0.36);
        fillPlate(ctx, [[x, y - 3], [x + 1.6 * turn, y - 0.4], [x, y + 3], [x - 1.6 * turn, y - 0.4]], sign, { round: true, ink: 0.3 });
        for (let i = 0; i < 8; i += 1) dab(ctx, x + Math.cos((i / 8) * Math.PI * 2) * 5.05 * turn, y + Math.sin((i / 8) * Math.PI * 2) * 5.4, 0.4 * turn, 0.4, 0, '#7a5420');
      }, 3);
      break;
    }
    case 'none':
      break;
    default:
      drawBackpack(figure, ctx, outfit, body);
  }
}
