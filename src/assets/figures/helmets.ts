import { mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { poly } from '../kit/surface';
import type { Patch } from './relief';
import type { Rig } from './rig';

/** Helme, Zauberhut und Stachelkranz über der Kopfmitte in Höhe `z`. */
export function drawHelmet({ skull: figure, ctx, pose, outfit: { hat, hatColor, trim } }: Rig, r: number, z: number): void {
  const top = z + r * 0.55;
  const dark = mix(hatColor, '#1b1326', 0.4);
  switch (hat) {
    case 'kettle':
      // Eisenhut mit breiter Krempe, Grat und Nieten.
      figure.ball([0, 0, top - r * 0.06], r * 1.42, hatColor, 0.1, {
        part: 'krempe', mat: 'metal', flat: 0.52, level: true,
        decal: (f, s) => (Math.abs(Math.hypot(f, s) - r * 1.12) < 0.34 && Math.abs(Math.sin(Math.atan2(s, f) * 5)) < 0.3 ? { color: rgb(trim), mat: 'metal' } : null),
      });
      figure.limb([0, 0, top], [-0.1, 0, top + r * 0.36], r * 0.86, r * 0.7, hatColor, 0.5, { part: 'hut', mat: 'metal', decal: (_, s) => (Math.abs(s) < r * 0.09 ? { color: mix(hatColor, '#ffffff', 0.4), mat: 'metal' } : null) });
      figure.loop([0, 0, top + r * 0.06], r * 0.82, r * 0.82, r * 0.1, dark, 0.7, { mat: 'leather', ink: 0.24 });
      figure.ball([0, 0, top + r * 1.1], r * 0.16, trim, 0.8, { mat: 'metal', ink: 0.3 });
      break;
    case 'crested': {
      // Rundhelm mit Nasenschutz, Wangenklappen und wehendem Federbusch.
      const wind = pose.swing * 0.6;
      const plume = trim === '#f0c452' ? '#c8432f' : trim;
      figure.limb([-0.3, 0, top - r * 0.12], [-0.3, 0, top + r * 0.28], r * 1.06, r * 0.88, hatColor, 0.4, { part: 'hut', mat: 'metal' });
      figure.loop([-0.1, 0, top - r * 0.1], r * 1.04, r * 1.06, r * 0.13, trim, 0.7, { mat: 'metal', ink: 0.3 });
      figure.limb([r * 0.96, 0, top + r * 0.04], [r * 1.12, 0, z - r * 0.1], 0.66, 0.5, trim, 1.6, { part: 'nasenschutz', mat: 'metal', ink: 0.3 });
      for (const side of [-1, 1]) figure.limb([r * 0.42, side * r * 0.94, z + r * 0.34], [r * 0.6, side * r * 0.78, z - r * 0.42], r * 0.26, r * 0.12, hatColor, 0.6, { part: `wange${side}`, mat: 'metal' });
      figure.tube([[r * 0.5, 0, top + r * 1], [-r * 0.1, 0, top + r * 1.42], [-r * 0.7, wind * 0.4, top + r * 1.3], [-r * 1.18, wind, top + r * 0.8], [-r * 1.36, wind * 1.4, top + r * 0.2]], [r * 0.24, r * 0.4, r * 0.4, r * 0.32, r * 0.1], plume, 0.8, { mat: 'hair', part: 'busch', soft: 0.7 });
      break;
    }
    case 'wizard': {
      // Hoher geknickter Zauberhut mit Sternen und Band.
      const night: Patch = { color: mix(hatColor, trim, 0.8), mat: 'plain', plain: true };
      const fleck = (f: number, s: number, up: number): Patch | null => (Math.hypot(((f * 0.9 + s * 1.3 + 40) % 2.6) - 1.3, (up % 2.4) - 1.2) < 0.36 ? night : null);
      figure.ball([0, 0, top - r * 0.04], r * 1.58, hatColor, 0.1, { part: 'krempe', mat: 'cloth', flat: 0.5, level: true });
      figure.limb([0, 0, top], [-r * 0.16, 0, top + r * 1.1], r * 0.84, r * 0.5, hatColor, 0.5, { part: 'hut', mat: 'cloth', soft: 0.7, decal: (f, s, up) => (up < top + r * 0.42 ? { color: rgb(trim), mat: 'cloth' } : fleck(f, s, up)) });
      figure.limb([-r * 0.16, 0, top + r * 1.1], [-r * 0.92, pose.swing * 0.5, top + r * 1.86], r * 0.5, r * 0.13, hatColor, 0.5, { part: 'hut', mat: 'cloth', soft: 0.7 });
      figure.ball([-r * 0.98, pose.swing * 0.5, top + r * 1.98], r * 0.18, trim, 0.9, { mat: 'metal', ink: 0.3 });
      if (figure.toward(1, 0) > 0.1) figure.mark([r * 0.8, 0, top + r * 0.3], (x, y) => { star(ctx, x, y, r * 0.36, '#5a3a1c'); star(ctx, x, y, r * 0.27, '#fff3c0'); }, 1.6);
      break;
    }
    case 'spikes':
      // Hornkranz auf einer Panzerkappe.
      figure.limb([-r * 0.18, 0, top - r * 0.06], [-r * 0.24, 0, top + r * 0.22], r * 0.98, r * 0.82, hatColor, 0.4, { part: 'hut', mat: 'shell' });
      figure.loop([-0.4, 0, top - r * 0.08], r * 0.98, r * 1, r * 0.12, mix(hatColor, trim, 0.4), 0.6, { mat: 'leather', ink: 0.26 });
      for (const [a, s, up] of [[0.55, 0, 1.05], [0.1, -0.56, 0.95], [0.1, 0.56, 0.95], [-0.62, 0, 1.05], [-0.5, -0.5, 0.7], [-0.5, 0.5, 0.7]] as const) {
        figure.tube([[a * r, s * r, top + r * 0.5], [a * r - r * 0.06, s * r * 1.4, top + r * (0.5 + up * 0.55)], [a * r - r * 0.34, s * r * 1.52, top + r * (0.5 + up)]], [r * 0.24, r * 0.17, r * 0.04], trim, 0.7, { part: `dorn${a}${s}`, mat: 'shell', ink: 0.3 });
      }
      break;
    case 'blossom':
      // Haube aus einer großen Blüte mit zwei Lagen Blättern.
      for (const [layer, count, reach, drop] of [[0, 8, 1.24, 0.42], [1, 6, 0.86, 0.02]] as const) for (let i = 0; i < count; i += 1) {
        const a = ((i + layer * 0.5) / count) * Math.PI * 2;
        const [f, s] = [Math.cos(a) * r, Math.sin(a) * r];
        figure.tube([[f * 0.2, s * 0.2, top + r * 0.62], [f * reach * 0.7, s * reach * 0.7, top + r * (0.6 - drop * 0.4)], [f * reach, s * reach, top + r * (0.36 - drop)]], [r * 0.2, r * 0.36, r * 0.14], i % 2 ? mix(hatColor, '#ffffff', 0.24) : hatColor, 0.5 + layer * 0.4, { part: `bluete${layer}${i}`, mat: 'leaf', ink: 0.3 });
      }
      figure.ball([0, 0, top + r * 0.74], r * 0.36, '#ffd75e', 1.4, { part: 'stempel', mat: 'wool' });
      break;
    default:
      break;
  }
}

export function star(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  poly(ctx, Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k] as const;
  }), color);
}
