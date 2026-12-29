import { mix, rgb } from '../kit/color';
import { drawHelmet } from './helmets';
import type { Hat } from './outfits';
import type { Patch } from './relief';
import type { Rig } from './rig';
import type { Fabric } from './skeleton';

/** Höhe über der Kopfmitte in Kopfhalbmessern, ab der eine Kopfbedeckung den Kopf ganz verdeckt. */
const COVER: Partial<Record<Hat, number>> = { cap: 0.52, pointed: 0.4, straw: 0.42, hood: 0.7, helmet: 0.4, top: 0.42, band: 0.42, mitre: 0.46, kettle: 0.42, crested: 0.4, wizard: 0.44, spikes: 0.46, blossom: 0.5 };

/** Was unter der Kopfbedeckung liegt, nimmt deren Farbe an. So schaut nirgends Haut durch den Stoff. */
export function underHat({ outfit: { hat, hatColor } }: Rig, r: number, z: number, cover = COVER[hat]): (f: number, s: number, up: number) => Patch | null {
  if (cover === undefined) return () => null;
  const patch: Patch = { color: mix(hatColor, '#20142c', 0.2), mat: 'cloth', plain: true };
  const line = z + r * cover;
  return (f, s, up) => (up > line || (hat === 'hood' && f < r * 0.12 + Math.abs(up - z) * 0.1 - Math.abs(s) * 0.12) ? patch : null);
}

/** Tiefe Krempen verdecken die Brauen. */
export const hidesBrows = (hat: Hat): boolean => hat !== 'hood' && hat !== 'mitre' && hat !== 'spikes' && hat !== 'blossom';

const FELT: Fabric = { part: 'hut', mat: 'cloth', soft: 0.7 };

/** Kopfbedeckung über der Kopfmitte in Höhe `z`, `r` ist der Halbmesser des Kopfs. */
export function drawHat(rig: Rig, r: number, z: number): void {
  const { skull: figure, outfit: { hat, hatColor, trim }, pose } = rig;
  const top = z + r * 0.55;
  const dark = mix(hatColor, '#20142c', 0.34);
  const band: Patch = { color: rgb(trim), mat: 'cloth' };
  switch (hat) {
    case 'cap': {
      // Schiebermütze: flach, weich und nach vorn über den Schirm gezogen, mit Nähten zum Knopf.
      const seam: Patch = { color: mix(hatColor, '#20142c', 0.4), mat: 'cloth', plain: true };
      figure.limb([-r * 0.18, 0, z + r * 0.78], [r * 0.22, 0, z + r * 0.7], r * 1.06, r * 0.98, hatColor, 0.5, {
        ...FELT, flat: 0.62, decal: (f, s) => (Math.abs(Math.sin(Math.atan2(s, f + 0.2) * 3)) < 0.1 ? seam : null),
      });
      figure.loop([-0.1, 0, z + r * 0.52], r * 0.9, r * 0.92, r * 0.13, dark, 0.3, { mat: 'cloth', ink: 0.26 }, 0.2);
      figure.limb([r * 0.92, -r * 0.4, z + r * 0.5], [r * 0.92, r * 0.4, z + r * 0.5], r * 0.3, r * 0.3, dark, 0.7, { part: 'schirm', mat: 'cloth', flat: 0.6 });
      figure.ball([-r * 0.05, 0, z + r * 1.32], r * 0.13, dark, 1.4, { part: 'knopf', ink: 0.26 });
      break;
    }
    case 'pointed': {
      // Spitzer Filzhut mit Knick, Krempe und Feder.
      figure.ball([0, 0, top - r * 0.12], r * 1.32, hatColor, 0.2, { part: 'krempe', mat: 'cloth', flat: 0.5, level: true });
      figure.limb([0, 0, top], [-r * 0.36, 0, top + r * 0.8], r * 0.86, r * 0.5, hatColor, 0.6, FELT);
      figure.limb([-r * 0.36, 0, top + r * 0.8], [-r * 1.05, 0, top + r * 1.12], r * 0.5, r * 0.12, hatColor, 0.6, FELT);
      figure.loop([0, 0, top + r * 0.12], r * 0.82, r * 0.82, r * 0.12, trim, 0.8, { mat: 'leather', ink: 0.22 });
      figure.tube([[0, r * 0.84, top], [-r * 0.5, r * 1.02, top + r * 0.6], [-r * 1.1, r * 1.05, top + r * 0.86]], [0.5, 0.85, 0.2], '#fff1d8', 1, { mat: 'leaf', part: 'feder', ink: 0.26 });
      break;
    }
    case 'straw': {
      // Breite geflochtene Krempe und rundes Kopfteil mit Band.
      const weave: Patch = { color: mix(hatColor, '#8a5a24', 0.42), mat: 'plain', plain: true };
      const ringed = (f: number, s: number): Patch | null => ((Math.hypot(f, s) * 1.05) % 1 < 0.24 || Math.abs(Math.sin(Math.atan2(s, f) * 11)) < 0.12 ? weave : null);
      figure.ball([0, 0, top - r * 0.06], r * 1.66, hatColor, 0.1, { part: 'krempe', mat: 'plain', flat: 0.5, level: true, decal: (f, s) => ringed(f, s) });
      figure.limb([0, 0, top], [0, 0, top + r * 0.42], r * 0.82, r * 0.68, hatColor, 0.5, { part: 'hut', mat: 'plain', decal: (f, s, up) => (up < top + r * 0.42 ? band : ringed(f + up * 0.7, s)) });
      break;
    }
    case 'hood': {
      // Kapuze mit Saum, hinten fällt sie in Falten auf die Schultern.
      const sway = pose.swing * 0.4;
      figure.limb([-r * 0.16, 0, z + r * 0.12], [-r * 0.34, 0, top], r * 1.08, r * 0.84, hatColor, -0.5, FELT);
      figure.limb([-r * 0.34, 0, top], [-r * 0.9, 0, top + r * 0.3], r * 0.84, r * 0.2, hatColor, -0.3, FELT);
      figure.limb([-r * 0.4, 0, z - r * 0.4], [-r * 0.62, sway, z - r * 1.1], r * 0.86, r * 0.56, hatColor, -0.8, FELT);
      figure.tube([[r * 0.22, -r * 0.92, z - r * 0.62], [r * 0.52, -r * 0.92, z + r * 0.2], [r * 0.58, -r * 0.5, z + r * 0.84], [r * 0.56, 0, z + r * 1.04], [r * 0.58, r * 0.5, z + r * 0.84], [r * 0.52, r * 0.92, z + r * 0.2], [r * 0.22, r * 0.92, z - r * 0.62]], [r * 0.2], mix(hatColor, trim, 0.22), 0.5, { mat: 'cloth', part: 'kapuzensaum', ink: 0.3 });
      break;
    }
    case 'helmet':
      // Runder Helm mit Rand, Mittelgrat und Knauf.
      figure.limb([-0.2, 0, top - r * 0.14], [-0.2, 0, top + r * 0.24], r * 1.02, r * 0.86, hatColor, 0.4, {
        part: 'hut', mat: 'metal', decal: (_, s, up) => (Math.abs(s) < r * 0.14 && up > top ? { color: mix(hatColor, '#ffffff', 0.3), mat: 'metal' } : null),
      });
      figure.loop([0, 0, top - r * 0.12], r * 1.02, r * 1.04, r * 0.15, dark, 0.7, { mat: 'metal', ink: 0.3 });
      for (const side of [-1, 1]) figure.ball([r * 0.72, side * r * 0.74, top - r * 0.08], r * 0.1, trim, 1, { mat: 'metal', ink: 0.2 });
      figure.ball([-0.2, 0, top + r * 1.16], r * 0.17, trim, 0.6, { mat: 'metal', ink: 0.3 });
      break;
    case 'top':
      // Zylinder mit geschwungener Krempe und Band.
      figure.ball([0, 0, top], r * 1.3, hatColor, 0.1, { part: 'krempe', mat: 'cloth', flat: 0.5, level: true });
      figure.limb([0, 0, top + r * 0.06], [-r * 0.06, 0, top + r * 0.86], r * 0.72, r * 0.76, hatColor, 0.5, { ...FELT, soft: 0.3, decal: (_, __, up) => (up < top + r * 0.42 ? band : null) });
      figure.ball([-r * 0.06, 0, top + r * 1.34], r * 0.7, mix(hatColor, '#ffffff', 0.1), 1.1, { part: 'deckel', mat: 'cloth', flat: 0.42 });
      break;
    case 'band': {
      // Kopftuch, hinten geknotet, die Enden flattern.
      const wind = Math.abs(pose.swing) * 0.7;
      figure.limb([-r * 0.08, 0, top - r * 0.16], [-r * 0.14, 0, top], r * 0.98, r * 0.92, hatColor, 0.2, { ...FELT, decal: (f, s, up) => (up < top + r * 0.12 && (f * 1.3 + s) % 2 < 0.34 ? { color: mix(hatColor, '#ffffff', 0.4), mat: 'cloth', plain: true } : null) });
      figure.ball([-r * 1.02, 0, z + r * 0.42], r * 0.2, dark, 0.2, { part: 'knoten', mat: 'cloth' });
      for (const side of [-1, 1]) figure.tube([[-r * 1.04, side * 0.3, z + r * 0.42], [-r * 1.3 - wind, side * 1.3, z + r * 0.06], [-r * 1.42 - wind * 1.6, side * 1.7, z - r * 0.4 + wind * 0.4]], [0.55, 0.9, 0.35], hatColor, 0, { mat: 'cloth', part: `zipfel${side}`, ink: 0.3 });
      break;
    }
    case 'mitre':
      figure.limb([0, 0, top - r * 0.1], [0, 0, top + r * 0.5], r * 0.84, r * 0.74, hatColor, 0.4, { ...FELT, decal: (f, s, up) => (up < top + r * 0.2 || (f > 0 && Math.abs(s) < r * 0.13) ? band : null) });
      figure.limb([0, 0, top + r * 0.5], [0, 0, top + r * 1.5], r * 0.74, r * 0.14, hatColor, 0.4, FELT);
      figure.ball([0, 0, top + r * 1.62], r * 0.17, trim, 0.8, { mat: 'metal', ink: 0.3 });
      break;
    default:
      drawHelmet(rig, r, z);
  }
}
