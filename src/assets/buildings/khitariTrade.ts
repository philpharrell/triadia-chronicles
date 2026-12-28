import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { bigCoin, vaultDoor } from '../kit/civic';
import { css, lit } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { paintSurface, project } from '../kit/iso3d';
import { contactShadow, hanging, torch } from '../kit/props';
import { coinHeap } from '../kit/setpieces';
import { dab, line, poly } from '../kit/surface';
import { combWindow, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { amberCrystal, pot } from './khitariProps';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Infostätte: ein riesiger Schalltrichter verkündet die Neuigkeiten, daneben Wachstafeln. */
function newsstand(b: Brush): void {
  kit.ground(b);
  contactShadow(b, -0.04, -0.06, 0.28);
  const stem = hive(b, -0.04, -0.06, [[0.3, 0], [0.25, 8], [0.13, 18], [0.1, 32], [0.13, 40]], KH.comb, 4.8);
  ribs(b, stem, 5, 2.6);
  combWindow(b, stem, 0.5, 0.2, 3);
  const [px, py] = project([-0.04, -0.06, 40]);
  // Der Trichter öffnet sich nach links vorn.
  const { ctx } = b;
  const bell = (g: number, fill: string | CanvasGradient): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(px + 9 + g, py + 2);
    ctx.quadraticCurveTo(px + 16 + g, py - 14, px + 2, py - 19 - g);
    ctx.quadraticCurveTo(px - 6, py - 22 - g, px - 14, py - 35 - g);
    ctx.lineTo(px - 21 - g, py - 2 + g);
    ctx.quadraticCurveTo(px - 8, py - 7 + g, px - 5 - g, py + 3);
    ctx.fill();
  };
  bell(1.4, KH.chitinDark);
  const shell = ctx.createLinearGradient(px - 14, py - 30, px + 10, py);
  shell.addColorStop(0, '#f6d48a');
  shell.addColorStop(0.5, KH.comb);
  shell.addColorStop(1, KH.shell);
  bell(0, shell);
  for (const t of [0.24, 0.5, 0.76]) line(ctx, [[px - 15 + t * 20, py - 32 + t * 13], [px - 16 + t * 15, py - 3 + t * 3]], 'rgba(90,48,24,0.55)', 1.2);
  dab(ctx, px - 18, py - 18.6, 8.6, 18.4, 0.2, KH.chitinDark);
  dab(ctx, px - 18, py - 18.6, 7.2, 16.8, 0.2, '#f3c667');
  dab(ctx, px - 17, py - 18.2, 5.4, 13.6, 0.2, '#7a3f1c');
  dab(ctx, px - 15.6, py - 17.8, 3.2, 8.6, 0.2, b.lit ? '#ffb52e' : '#4a2a30');
  b.emitters.push({ kind: 'notes', x: px - 26, y: py - 26, size: 7 }, { kind: 'papers', x: px + 14, y: py + 18, size: 7 });
  // Wachstafeln mit Zeichen an einem Gestell.
  for (const [x, y, k] of [[0.3, 0.12, 0], [0.12, 0.34, 1]] as const) {
    const [tx, ty] = project([x, y, 0]);
    dab(b.ground, tx + 1, ty + 1, 7, 2.6, 0, 'rgba(36,20,30,0.4)');
    const tablet = (g: number): [number, number][] => [[-6 - g, 0], [-7 - g, -9], [-4, -17 - g], [4, -17 - g], [7 + g, -9], [6 + g, 0]].map(([ox = 0, oy = 0]) => [tx + ox, ty + oy]);
    poly(ctx, tablet(1.2), KH.chitinDark);
    poly(ctx, tablet(0), '#f3d694');
    for (const o of [-13.6, -10.6, -7.6, -4.6]) line(ctx, [[tx - 4, ty + o], [tx + (k ? 2.4 : 4), ty + o]], KH.chitin, 1.2);
    if (k) dab(ctx, tx + 3.4, ty - 4.2, 1.7, 1.7, 0, '#c9402f');
  }
  for (const side of [-1, 1]) horn(b, px + side * 4, py - 17, px + 6 + side * 5, py - 32, side * 3, 1.4);
}

/** Schatzwabe: sechseckiger Goldtresor aus Wabenplatten, gekrönt von einer Münze. */
function bank(b: Brush): void {
  kit.ground(b);
  const x = -0.06;
  const y = -0.08;
  contactShadow(b, x, y, 0.8, 0.5);
  /** Ecken des Prismas, zwei Ecken liegen links und rechts außen. */
  const corner = (i: number, r: number, z: number): Vec3 => {
    const a = Math.PI * (0.75 - i / 3);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
  };
  const side = (i: number, r0: number, r1: number, z0: number, z1: number): Shape => (u, v) => {
    const r = r0 + (r1 - r0) * v;
    const z = z0 + (z1 - z0) * v;
    const p = corner(i, r, z);
    const q = corner(i + 1, r, z);
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, z];
  };
  const lid = (r: number, z: number, color: string): void => poly(b.ctx, Array.from({ length: 6 }, (_, i) => project(corner(i, r, z))), color);
  const prism = (r0: number, r1: number, z0: number, z1: number, color: string, cells: number): Shape[] => {
    const faces = [0, 1, 2].map((i) => side(i, r0, r1, z0, z1));
    for (const face of faces) {
      paintSurface(b.ctx, face, cells > 0
        ? { color, style: 'hex', rows: Math.max(2, Math.round((z1 - z0) / 6.4)), columns: cells, rng: b.rng, jitter: 0.12, gap: 0.7, accent: { color: '#ffe08a', chance: 0.24 } }
        : { ...PLAIN, color, rng: b.rng });
    }
    return faces;
  };
  prism(0.88, 0.84, 0, 6, KH.chitin, 0);
  lid(0.84, 6, css(lit(KH.shell, 0.7)));
  const faces = prism(0.74, 0.68, 6, 42, '#e6a52e', 5);
  for (let i = 0; i <= 3; i += 1) {
    const path = [project(corner(i, 0.74, 6)), project(corner(i, 0.68, 42))];
    line(b.ctx, path, KH.chitinDark, 5);
    line(b.ctx, path.map(([px, py]) => [px - 0.6, py] as const), KH.shell, 2.8);
  }
  const front = faces[1];
  if (front) vaultDoor(b, front, 0.5, 0.42, 13);
  for (const i of [0, 2]) { const face = faces[i]; if (face) combWindow(b, face, 0.5, 0.46, 5); }
  prism(0.8, 0.82, 42, 48, KH.chitin, 0);
  prism(0.82, 0.32, 48, 68, KH.amber, 6);
  for (let i = 0; i <= 3; i += 1) line(b.ctx, [project(corner(i, 0.82, 48)), project(corner(i, 0.32, 68))], KH.chitinDark, 3.4);
  lid(0.34, 68, KH.chitin);
  const [px, py] = project([x, y, 82]);
  for (const s of [-1, 1]) horn(b, px + s * 8, py + 13, px + s * 17, py - 12, s * 12, 3);
  bigCoin(b, px, py, 11.6);
  coinHeap(b, 0.8, 0.44);
  pot(b, 0.44, 0.78, 1);
  amberCrystal(b, -0.7, 0.72, 0.8);
  torch(b, 0.86, 0.06, 15);
  hanging(b, side(0, 0.7, 0.7, 6, 42), 0.86, 0.94, 5, 16);
}

export const khitariTrade: Partial<Record<BuildingId, (b: Brush) => void>> = { newsstand, bank };
