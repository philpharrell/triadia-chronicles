import type { BuildingId, NationId } from '../../core/contracts';
import type { Brush, NationKit } from '../kit/brush';
import { css, lit } from '../kit/color';
import { project } from '../kit/iso3d';
import { crate, flagPole, logPile, sack, shrub, stonePile, torch } from '../kit/props';
import { anvilForge, coinHeap, hay, mineHill, orb, stall, trainingDummy, weaponRack } from '../kit/setpieces';
import type { SignIcon } from '../kit/signs';
import { signPost } from '../kit/signs';
import { dab } from '../kit/surface';

export interface Tones { grand: string; quiet: string; bright: string; rock: string; leaf: string; magic: string; luxury: SignIcon }

export const TONES: Record<NationId, Tones> = {
  azurier: { grand: '#2f7fc4', quiet: '#b9783f', bright: '#d9623e', rock: '#a59aa6', leaf: '#6da544', magic: '#6fc6ff', luxury: 'mushroom' },
  sylvaris: { grand: '#25704a', quiet: '#6f9a45', bright: '#3f8f7c', rock: '#b9b3a2', leaf: '#4f9a4b', magic: '#8df0b0', luxury: 'cake' },
  khitari: { grand: '#d98e1f', quiet: '#a8622c', bright: '#f0b84a', rock: '#a08468', leaf: '#7f8f3a', magic: '#ffb347', luxury: 'cigar' },
};

type Painter = (b: Brush, kit: NationKit, tones: Tones) => void;

/** Gebäude späterer Phasen, gebaut aus dem Baukasten des Volkes und einem unverwechselbaren Detail. */
export const COMMON_BUILDINGS: Partial<Record<BuildingId, Painter>> = {
  market: (b, kit, t) => {
    const { primary, accent, secondary } = b.nation.colors;
    stall(b, -0.7, -0.9, primary, ['#e08a3c', '#d8503f']);
    stall(b, 0.5, -0.95, accent, ['#8fbf4d', '#e8c84a']);
    kit.pavilion(b, { x: -0.04, y: 0, r: 0.42, h: 27, rise: 24, roof: t.grand });
    coinHeap(b, -0.02, 0.14);
    stall(b, -0.96, 0.3, secondary, ['#b06bb0', '#f1e2b8']);
    stall(b, 0.98, 0.2, primary, ['#c98b4b', '#f3d38a']);
    stall(b, 0.1, 1.06, accent, ['#d8503f', '#8fbf4d', '#f1c84a']);
    signPost(b, 1.02, 0.96, 'scales');
    crate(b, -0.6, 1.1, 0, 0.24);
    sack(b, -0.84, 1.02);
  },
  embassy: (b, kit, t) => {
    kit.house(b, { x: -0.08, y: -0.18, r: 0.6, h: 34, rise: 30, roof: t.grand, windows: 3 });
    for (const [x, y] of [[-0.8, 0.5], [0.72, 0.3], [0.44, 0.72]] as const) flagPole(b, x, y, 0, 42, 11);
    signPost(b, -0.16, 0.86, 'scroll', 0.86);
    shrub(b, 0.78, -0.24, 5.5, t.leaf, '#fff2c9');
  },
  mine: (b, _kit, t) => {
    mineHill(b, t.rock);
    logPile(b, -0.56, 0.68, 2);
    stonePile(b, 0.8, 0.24, '#8c93a8');
    signPost(b, -0.24, 0.84, 'pick', 0.84);
  },
  weaponsmith: (b, kit, t) => {
    kit.house(b, { x: -0.26, y: -0.24, r: 0.5, h: 28, rise: 26, roof: t.quiet, windows: 2, chimney: true });
    kit.pavilion(b, { x: 0.52, y: -0.06, r: 0.32, h: 25, rise: 17, roof: t.bright });
    anvilForge(b, 0.46, 0.22);
    weaponRack(b, -0.32, 0.72);
    signPost(b, 0.12, 0.86, 'sword', 0.9);
  },
  barracks: (b, kit, t) => {
    kit.fence(b, 1.4, true);
    kit.tower(b, { x: 0.94, y: -0.98, r: 0.24, h: 52, rise: 22, roof: t.grand, door: false, windows: 2 });
    kit.house(b, { x: -0.78, y: -0.62, r: 0.56, h: 30, rise: 27, roof: t.grand, windows: 2 });
    kit.house(b, { x: 0.18, y: -0.72, r: 0.46, h: 28, rise: 25, roof: t.quiet, windows: 2, door: false });
    for (const [x, y] of [[-0.62, 0.56], [0.06, 0.4], [0.72, 0.16]] as const) trainingDummy(b, x, y);
    weaponRack(b, 0.86, 0.78);
    signPost(b, -0.92, 1.0, 'sword');
    flagPole(b, 1.12, 0.4, 0, 48, 14);
    kit.fence(b, 1.4, false);
  },
  smallOutpost: (b, kit, t) => {
    kit.fence(b, 0.43, true);
    kit.tower(b, { x: 0, y: -0.02, r: 0.22, h: 50, rise: 23, roof: t.grand, windows: 2 });
    flagPole(b, 0.36, 0.1, 0, 38, 10);
    torch(b, -0.24, 0.38, 12);
  },
  largeOutpost: (b, kit, t) => {
    kit.fence(b, 0.92, true);
    kit.tower(b, { x: -0.54, y: -0.42, r: 0.24, h: 54, rise: 22, roof: t.grand, door: false, windows: 2 });
    kit.tower(b, { x: 0.52, y: -0.5, r: 0.24, h: 54, rise: 22, roof: t.grand, door: false, windows: 2 });
    kit.house(b, { x: 0.04, y: 0.1, r: 0.46, h: 30, rise: 24, roof: t.quiet, windows: 1 });
    weaponRack(b, -0.5, 0.66);
    flagPole(b, 0.72, 0.42, 0, 46, 13);
    kit.fence(b, 0.92, false);
  },
  beastFarm: (b, kit, t) => {
    kit.fence(b, 1.4, true);
    kit.house(b, { x: -0.7, y: -0.7, r: 0.62, h: 32, rise: 32, roof: t.quiet, windows: 2 });
    hay(b, 0.52, -0.92, 1.4);
    hay(b, 0.92, -0.72, 1.15);
    beast(b, 0.42, 0.1, 1.15, b.nation.colors.primary);
    beast(b, -0.52, 0.74, 0.9, b.nation.colors.accent);
    crate(b, 1.1, 0.5, 0, 0.26);
    signPost(b, 0.62, 1.12, 'paw');
    kit.fence(b, 1.4, false);
  },
  mageTower: (b, kit, t) => {
    kit.house(b, { x: -0.36, y: 0.02, r: 0.38, h: 22, rise: 22, roof: t.quiet, windows: 1 });
    kit.tower(b, { x: 0.2, y: -0.2, r: 0.38, h: 84, rise: 36, roof: t.grand, door: true, windows: 3 });
    orb(b, 0.2, -0.2, 140, 8, t.magic);
    for (const [x, y, z] of [[-0.42, -0.6, 84], [0.76, 0.3, 74], [-0.06, 0.5, 58]] as const) orb(b, x, y, z, 3.2, t.magic);
    signPost(b, 0.36, 0.78, 'star', 0.9);
  },
};

/** Gutmütiger Reitkäfer im Gehege. */
function beast(b: Brush, x: number, y: number, s: number, color: string): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 3, py + 1, 17 * s, 6.5 * s, 0, 'rgba(36,24,48,0.45)');
  ctx.strokeStyle = '#3a2430';
  ctx.lineWidth = 2.4 * s;
  for (const ox of [-9, -2, 5]) {
    ctx.beginPath();
    ctx.moveTo(px + ox * s, py - 7 * s);
    ctx.quadraticCurveTo(px + (ox - 3) * s, py - 5 * s, px + (ox - 3) * s, py + 1 * s);
    ctx.stroke();
  }
  const shell = ctx.createRadialGradient(px - 7 * s, py - 17 * s, 0, px, py - 9 * s, 17 * s);
  shell.addColorStop(0, css(lit(color, 0.95)));
  shell.addColorStop(0.5, css(lit(color, 0.55)));
  shell.addColorStop(1, css(lit(color, 0.1)));
  dab(ctx, px, py - 9.4 * s, 14.4 * s, 10 * s, 0, '#2c1a28');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.ellipse(px, py - 10 * s, 13.4 * s, 9.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,20,34,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(px + 3 * s, py - 10 * s, 5 * s, 9.2 * s, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  dab(ctx, px + 13 * s, py - 8 * s, 5.4 * s, 5 * s, 0, '#4a2e30');
  dab(ctx, px + 14.6 * s, py - 9.4 * s, 1.7 * s, 1.9 * s, 0, '#ffe9a8');
  dab(ctx, px + 15 * s, py - 9.2 * s, 0.8 * s, 1 * s, 0, '#1d1220');
  ctx.strokeStyle = '#4a2e30';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(px + 14 * s, py - 12 * s);
  ctx.quadraticCurveTo(px + 17 * s, py - 20 * s, px + 22 * s, py - 18 * s);
  ctx.stroke();
}
