import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import { goggles, mask } from './faces';
import { drawHat } from './heads';
import type { Anatomy, Rig } from './rig';
import type { BodyPoint } from './skeleton';

const DARK = '#4a2a1c';
const STRIPE = '#f2b544';

/** Geringelter Hinterleib: Lage nach hinten, Höhe über der Hüfte, Halbmesser. */
const ABDOMEN = [[-2, 0.4, 2.3], [-3.6, -0.7, 2.9], [-5.2, -2, 3], [-6.6, -3.5, 2.6], [-7.7, -5, 1.9], [-8.4, -6.2, 1.1]] as const;

/** Schmaler Leib mit kurzer Weste, Halstuch, Hinterleib und Flügeln. */
function torso(rig: Rig): void {
  const { figure, outfit, costume, build, hip, chest: [chestF, chestZ] } = rig;
  const { belly, chest } = build;
  const { body, accent, robe, skin } = costume;
  ABDOMEN.forEach(([f, z, r], i) => figure.ball([f, 0, hip + z], r, i % 2 === 0 ? STRIPE : DARK, -0.3));
  figure.limb([0, 0, hip], [chestF * 0.5, 0, hip + 3], belly * 0.95, belly * 0.8, skin);
  figure.limb([chestF * 0.5, 0, hip + 3], [chestF, 0, chestZ - 1.4], belly, chest, body);
  if (robe) figure.limb([0.4, 0, hip - 4.6], [0.2, 0, hip + 2.4], 3, belly, body, 0.2);
  else {
    // Kurzer Schurz mit ausgefranstem Saum.
    for (const [f, s] of [[1.3, -1.5], [1.7, 0], [1.3, 1.5], [-0.6, -1.9], [-0.6, 1.9]] as const) {
      figure.limb([f * 0.6, s * 0.8, hip + 1.6], [f * 1.25, s * 1.3, hip - 3.2], 1.4, 0.7, s === 0 ? accent : body, 0.5);
    }
  }
  figure.limb([0.5, -belly * 0.7, hip + 1.9], [0.5, belly * 0.7, hip + 1.9], 1.15, 1.15, outfit.trim, 0.9);
  // Das Halstuch trägt die Farbe des Berufs.
  figure.limb([chestF + 0.6, -1.7, chestZ + 0.4], [chestF + 0.6, 1.7, chestZ + 0.4], 1.75, 1.75, accent, 0.6);
  figure.limb([chestF + 1.8, 0, chestZ], [chestF + 2.4, 0, chestZ - 3.6], 1.6, 0.4, accent, 1.2);
  for (const side of [-1, 1]) wings(rig, side);
}

/** Je Seite ein großer und ein kleiner durchscheinender Flügel, die beim Gehen schwirren. */
function wings({ figure, ctx, hip, chest: [chestF, chestZ], flutter }: Rig, side: number): void {
  const root: BodyPoint = [chestF - 1.8, side * 1.1, chestZ - 0.6];
  for (const [far, drop, width, open] of [[-5.6, -4.6, 2.8, 4.8], [-6.6, -4.6, 3.6, 8.2]] as const) {
    const tip: BodyPoint = [far - flutter * 0.8, side * (open + flutter * 1.9), hip + drop + flutter * 1.5];
    figure.mark([chestF - 3.4, side * 2.6, chestZ - 2], () => wing(ctx, figure.screen(root), figure.screen(tip), width), -0.5);
  }
}

function wing(ctx: Ctx, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], width: number): void {
  const length = Math.hypot(bx - ax, by - ay);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(by - ay, bx - ax));
  const blade = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(length * 0.3, -width * 0.7, length * 0.75, -width * 1.5, length, -width * 0.2);
    ctx.bezierCurveTo(length * 1.06, width * 0.7, length * 0.6, width * 1.4, 0, 0);
  };
  const shine = ctx.createLinearGradient(0, 0, length, 0);
  shine.addColorStop(0, 'rgba(255,246,222,0.8)');
  shine.addColorStop(0.55, 'rgba(214,242,248,0.74)');
  shine.addColorStop(1, 'rgba(238,230,252,0.82)');
  blade();
  ctx.fillStyle = shine;
  ctx.fill();
  ctx.strokeStyle = 'rgba(104,72,58,0.85)';
  ctx.lineWidth = 0.55;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,96,92,0.5)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (const [end, bow] of [[0.92, -0.5], [0.84, 0.3]] as const) {
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.5, width * bow, length * end, width * bow * 0.9);
  }
  ctx.stroke();
  ctx.restore();
}

/** Großer glatter Kopf mit dunklen Augen und gebogenen Fühlern. */
function head(rig: Rig): void {
  const { figure: body, ctx, build: { head: r }, outfit, costume: { skin }, pose, head: [f, z], flutter } = rig;
  const figure = body.shifted(f);
  figure.limb([-0.7, 0, z + 0.9], [1.5, 0, z - 1.7], r, r * 0.66, skin);
  if (outfit.mask) mask(rig);
  const goggled = outfit.hat === 'band' || outfit.tool === 'hammer' || outfit.tool === 'pick';
  for (const side of [-1, 1]) {
    if (figure.toward(0.8, side * 0.72) < -0.05) continue;
    figure.mark([r * 0.72, side * r * 0.66, z + 0.2], (x, y) => {
      const turn = figure.toward(1, 0) > 0.9 ? side * 0.28 : 0.1;
      dab(ctx, x, y, 2.1, 2.7, turn, '#1f1018');
      dab(ctx, x + 0.1, y + 0.6, 1.6, 1.8, turn, '#5a2418');
      dab(ctx, x - 0.6, y - 1, 0.75, 0.8, 0, '#fff0c4');
    }, 3);
  }
  if (figure.toward(1, 0) > -0.1) figure.mark([r * 1.02, 0, z - r * 0.72], (x, y) => {
    ctx.strokeStyle = css(mix(skin, DARK, 0.8));
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(x, y - 1, 1.2, 0.5, Math.PI - 0.5);
    ctx.stroke();
  }, 3);
  hat(rig);
  if (goggled) goggles(rig, z + r * 0.72, 1.6);
  for (const side of [-1, 1]) {
    // In drei Gliedern nach außen und hinten gebogen, sie wippen beim Gehen nach.
    const sway = pose.bob * 0.5 + flutter * 0.4;
    const joints: readonly BodyPoint[] = [
      [1.7, side * 1.5, z + r * 0.8], [2.8, side * 2.6, z + r + 3.2], [2.2 - sway * 0.4, side * 4.1, z + r + 5], [0.6 - sway, side * 5.8, z + r + 5.2 + sway * 0.4],
    ];
    joints.slice(1).forEach((to, i) => figure.limb(joints[i] ?? to, to, 0.62 - i * 0.08, 0.54 - i * 0.08, '#6b3a1c', 2));
    figure.ball(joints[3] ?? [0, 0, z], 0.85, STRIPE, 2.1);
  }
}

/** Flache Kopfbedeckungen, die Augen und Fühler frei lassen. */
function hat({ figure: body, ctx, build: { head: r }, outfit, head: [f, z] }: Rig): void {
  const figure = body.shifted(f);
  const { hatColor, trim } = outfit;
  const top = z + r * 0.7;
  switch (outfit.hat) {
    case 'cap':
      figure.limb([-1.2, 0, top], [-1.6, 0, top + 1.4], r * 0.84, r * 0.6, hatColor, 0.6);
      break;
    case 'band':
      figure.limb([-0.9, 0, top - 0.4], [-1, 0, top], r * 0.94, r * 0.86, hatColor, 0.5);
      break;
    case 'helmet':
      figure.limb([-0.9, 0, top - 0.2], [-1.1, 0, top + 0.8], r * 0.98, r * 0.8, hatColor, 0.6);
      figure.limb([2.4, 0, top + 2.4], [-1, 0, top + 6.6], 1.35, 0.3, trim, 1.5);
      break;
    case 'top':
      figure.limb([-1.2, 0, top + 0.8], [-1.6, 0, top + 4.6], r * 0.66, r * 0.52, hatColor, 0.8);
      figure.limb([1, -1.7, top + 1.6], [1, 1.7, top + 1.6], 0.75, 0.75, trim, 1.5);
      break;
    case 'mitre':
      figure.limb([-0.6, 0, top], [-0.8, 0, top + 0.8], r * 0.8, r * 0.66, trim, 0.6);
      for (const s of [-1, 0, 1]) figure.limb([-0.4, s * 2, top + 1.8], [-0.6, s * 3, top + (s === 0 ? 8 : 6)], 1.4, 0.3, s === 0 ? '#ffb52e' : '#ffd36b', 1.2);
      break;
    default:
      drawHat(body, ctx, r * 0.94, [f - 0.5, z + 0.5], outfit);
  }
}

export const KHITARI: Anatomy = { torso, head };
