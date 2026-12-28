import { mix } from '../kit/color';
import { dab } from '../kit/surface';
import { mask, round } from './faces';
import { drawHat } from './heads';
import type { Anatomy, Rig } from './rig';

const GOLD = '#e2b93b';
const LEATHER = '#80502f';
const LEAF = '#6fae4c';

/** Hoch und schlank: geschnürte Tunika mit blattförmigem Saum und goldenen Schulterblättern. */
function torso({ figure, outfit, costume, build, pose, hip, chest: [chestF, chestZ] }: Rig): void {
  const { belly, chest } = build;
  const { body, accent, robe } = costume;
  figure.limb([0, 0, hip + 1.4], [chestF * 0.6, 0, hip + 4.6], belly * 1.12, belly * 0.92, body);
  figure.limb([chestF * 0.6, 0, hip + 4.6], [chestF, 0, chestZ - 1.6], belly * 0.92, chest, body);
  // Lederner Brustpanzer über der Tunika.
  if (!robe && !outfit.mask && !outfit.armor) {
    figure.limb([chestF * 0.7 + 0.5, 0, hip + 5.6], [chestF + 0.7, 0, chestZ - 2.4], belly * 0.95, chest * 0.86, '#4f8a42', 0.4);
    figure.limb([chestF + chest * 0.7, -1, chestZ - 3], [chestF + chest * 0.7, 1, chestZ - 3], 0.7, 0.7, '#d8b24a', 1.2);
  }
  figure.limb([chestF, 0, chestZ], [chestF * 1.2, 0, chestZ + 2.4], 1.25, 1.1, costume.skin, -0.1);
  if (robe) {
    // Langes, nach unten weites Gewand mit hellem Saum.
    figure.limb([-0.6, 0, 3.6], [0, 0, hip + 1.6], 3.9, belly, body, -0.1);
    figure.limb([-0.6, 0, 2.9], [-0.6, 0, 3.2], 3.95, 3.9, outfit.trim, -0.3);
  } else {
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2;
      const [f, s] = [Math.cos(angle), Math.sin(angle)];
      const sway = -Math.abs(pose.swing) * 0.5 + pose.swing * s * 0.9;
      const color = outfit.mask ? '#3b3849' : i === 0 ? accent : i % 2 === 0 ? '#b98f3c' : mix(body, i % 3 === 0 ? '#1e4a2a' : '#8fc25a', 0.3);
      figure.limb([f * belly * 0.7, s * belly * 0.8, hip + 1.4], [f * 3 + sway, s * 3.3, hip - 4.2 - (i % 2) * 0.9], 1.9, 0.35, color, 0.5);
    }
  }
  figure.limb([0.5, -belly * 0.8, hip + 2.6], [0.5, belly * 0.8, hip + 2.6], 1.5, 1.5, robe ? GOLD : LEATHER, 0.9);
  if (outfit.mask) return;
  // Schulterblätter und Schärpe in der Farbe des Berufs.
  for (const side of [-1, 1]) figure.limb([chestF, side * chest * 0.8, chestZ + 0.1], [chestF - 0.2, side * (chest + 2.1), chestZ - 1.9], 1.9, 0.6, robe ? accent : GOLD, 1);
  if (!robe) figure.limb([chestF + chest * 0.8, -chest * 0.6, chestZ - 1], [belly * 0.7, belly * 0.7, hip + 3.2], 0.7, 0.7, accent, 1.3);
}

const OPEN_HATS = new Set(['cap', 'band', 'top', 'mitre']);

/** Schmaler Kopf, lange Ohren, langes Haar oder Zöpfe mit Blättern und Federn. */
function head(rig: Rig): void {
  const { figure: body, ctx, build: { head: r }, outfit, costume: { skin, hair }, look, pose, head: [f, z] } = rig;
  const figure = body.shifted(f);
  const sway = Math.abs(pose.swing) * 0.9;
  figure.limb([-0.2, 0, z + 0.7], [0.5, 0, z - 1.3], r, r * 0.76, skin);
  figure.limb([-1.3, 0, z + 0.9], [-0.8, 0, z + 1.5], r * 1.05, r * 0.96, hair, -0.3);
  const covered = outfit.hat === 'hood';
  // Haaransatz unter der Kapuze.
  if (covered) figure.limb([r * 0.42, -r * 0.4, z + r * 0.62], [r * 0.42, r * 0.4, z + r * 0.62], r * 0.56, r * 0.56, hair, 0.9);
  if (!covered) {
    if (OPEN_HATS.has(outfit.hat)) figure.limb([-0.9, -0.9, z + 2], [-0.9, 0.9, z + 2], r * 0.92, r * 0.92, hair, 0.5);
    if (look !== 1) {
      // Offenes Haar bis zur Taille.
      figure.limb([-2.6, 0, z - 0.4], [-3.4 - sway, 0, z - 10.4], 3.3, 1.5, hair, -0.5);
      figure.limb([-3.4 - sway, 0, z - 10.4], [-3.6 - sway * 1.4, 0, z - 13.4], 1.5, 0.4, hair, -0.5);
      figure.ball([-3.4 - sway, 0, z - 9.6], 1.25, GOLD, -0.8);
    }
    // Zöpfe über die Schultern.
    for (const side of [-1, 1]) {
      const long = look === 1 ? 9.4 : 7;
      figure.limb([0.4, side * r * 0.88, z - 0.6], [1.8, side * (r * 0.8 + 0.4), z - long], look === 1 ? 1.3 : 1.05, 0.6, hair, 0.7);
      figure.ball([1.8, side * (r * 0.8 + 0.4), z - long + 0.6], 0.95, GOLD, 1.2);
    }
  }
  for (const side of [-1, 1]) figure.limb([-0.2, side * r * 0.86, z - 0.2], [-1.6, side * r * 1.66, z + 2.2], 0.95, 0.25, skin, 0.9);
  if (outfit.mask) mask(rig);
  round(rig, [r * 0.86, r * 0.42, z + 0.1], [0.92, 1.12], '#24482c');
  if (figure.toward(1, 0) > -0.1) figure.mark([r * 0.94, 0, z - r * 0.6], (x, y) => dab(ctx, x, y, 0.95, 0.36, 0, '#a84a44'), 3);
  hat(rig);
  if (covered) return;
  // Zwei Blätter und eine Feder hinter dem Ohr.
  for (const [side, back, up, color] of [[1, -4, 4.6, LEAF], [-1, -4, 4.6, LEAF], [1, -5.2, 2.4, '#fff3d8']] as const) {
    figure.limb([-1, side * r * 0.9, z + 1.4], [back, side * (r + 1.7), z + up], 1.15, 0.25, color, 1.4);
  }
}

/** Kopfschmuck statt Mützen, damit Haar und Ohren sichtbar bleiben. */
function hat({ figure: body, ctx, build: { head: r }, outfit, head: [f, z] }: Rig): void {
  const figure = body.shifted(f);
  const { hatColor, trim } = outfit;
  const brow = z + r * 0.56;
  const circlet = (color: string): void => {
    figure.limb([r * 0.5, -r * 0.7, brow], [r * 0.5, r * 0.7, brow], 0.8, 0.8, color, 1.4);
    for (const side of [-1, 1]) figure.limb([r * 0.4, side * r * 0.8, brow], [-r * 0.8, side * r * 0.7, brow + 0.4], 0.8, 0.8, color, 1);
  };
  switch (outfit.hat) {
    case 'cap':
      circlet(hatColor);
      // Zwei lange Federn, schräg nach hinten gesteckt.
      for (const [s, back, up, color] of [[-1.6, -4.6, 8, hatColor], [-2.6, -6, 5.6, '#fff3d8']] as const) figure.limb([-1.4, s, z + r * 0.7], [back, s * 1.7, z + up - 0.6], 1.05, 0.5, color, 1.2);
      break;
    case 'band':
      circlet(hatColor);
      for (const s of [-0.8, 0.8]) figure.limb([-r * 1.05, s, brow], [-r * 1.7, s * 2.4, brow - 5], 0.85, 0.5, hatColor, 0.8);
      break;
    case 'helmet':
      figure.limb([-0.5, 0, z + 1.8], [-0.7, 0, z + 2.6], r * 1.12, r * 0.98, hatColor, 0.6);
      for (const [a, b, up] of [[2.6, 0, 3.4], [0, -3.4, 4.6]] as const) figure.limb([a, 0, z + r + up - 2.2], [b, 0, z + r + up - 1], 0.85, 0.85, GOLD, 1.6);
      for (const side of [-1, 1]) figure.limb([0.4, side * r * 1.02, z + 1.4], [-1.8, side * (r + 1.4), z + 6.4], 1.2, 0.25, GOLD, 1.4);
      break;
    case 'top':
      circlet(GOLD);
      figure.limb([-1.2, 0, z + r * 1.05], [-1.9, 0, z + r + 2.4], 2.3, 2.7, hatColor, 0.9);
      figure.limb([-1.4, -1.8, z + r + 1], [-1.4, 1.8, z + r + 1], 0.8, 0.8, trim, 1.6);
      break;
    case 'mitre':
      circlet(hatColor);
      for (const s of [-1, -0.5, 0, 0.5, 1]) figure.limb([r * 0.62 - Math.abs(s) * 2, s * r * 0.8, brow + 0.4], [r * 0.5 - Math.abs(s) * 2.6, s * r * 1.2, brow + 6.6 - Math.abs(s) * 2.6], 1.25, 0.3, outfit.trim, 1.5);
      break;
    default:
      drawHat(body, ctx, r * 1.08, [f, outfit.hat === 'pointed' ? z - 0.8 : z + 0.3], outfit);
  }
}

export const SYLVARIS: Anatomy = { torso, head };
