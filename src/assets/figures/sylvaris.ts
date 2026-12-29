import { mix, rgb } from '../kit/color';
import { eyes, mask, mouth } from './faces';
import { drawHat, underHat } from './heads';
import type { Hat } from './outfits';
import type { Patch } from './relief';
import type { Anatomy, Rig } from './rig';
import type { BodyPoint, Fabric } from './skeleton';

const GOLD = '#d9ab42';
const LEATHER = '#7c4c2c';
const LEAF = '#74b34e';
/** Kopfbedeckungen, die den Schopf verdecken. Alle anderen sind hier nur Schmuck im Haar. */
const DRAPED = new Set<Hat>(['hood', 'pointed', 'straw', 'kettle', 'crested', 'wizard', 'spikes']);

/** Hoch und schlank: Tunika mit Ledermieder, Blattschurz, Schärpe und goldenen Schulterblättern. */
function torso(rig: Rig): void {
  const { figure, outfit, costume, build, pose, hip, chest: [chestF, chestZ] } = rig;
  const { belly, chest } = build;
  const { body, accent, robe } = costume;
  const plain = robe || outfit.mask !== undefined || outfit.armor !== undefined;
  const height = chestZ - hip;
  const bodice: Patch = { color: mix(LEATHER, '#a5673a', 0.35), mat: 'leather' };
  const lace: Patch = { color: rgb('#efcf8e'), mat: 'plain', plain: true };
  const trimmed: Patch = { color: rgb(robe ? outfit.trim : GOLD), mat: 'metal' };
  const skin: Patch = { color: rgb(costume.skin), mat: 'skin' };
  const decal = (f: number, s: number, z: number): Patch | null => {
    const up = z - hip;
    const front = f - chestF * Math.min(1, Math.max(0, up / height));
    const wide = Math.abs(s);
    if (robe) {
      if (front > 0 && wide < 0.5) return trimmed;
      return up > height - 0.9 + wide * 0.1 ? trimmed : null;
    }
    if (outfit.mask) return front > 0 && Math.abs(s + (up - 5) * 0.5) < 0.5 ? bodice : null;
    // Runder Ausschnitt, darunter das geschnürte Mieder.
    if (front > 0 && up > height - 1.5 + s * s * 0.34) return skin;
    if (front > 0 && up > height - 2 + s * s * 0.34) return trimmed;
    if (plain) return null;
    const top = height - 3 - s * s * 0.12;
    if (up < top) {
      if (front > 0.4 && wide < 0.62) return (up * 0.86) % 1 < 0.36 || wide < 0.12 ? lace : bodice;
      return bodice;
    }
    return null;
  };
  const cloth: Fabric = { part: 'rumpf', mat: 'cloth', soft: 0.75 };
  figure.limb([0, -belly * 0.34, hip + 0.8], [0, belly * 0.34, hip + 0.8], belly * 1.08, belly * 1.08, body, 0, { ...cloth, decal });
  figure.limb([0, 0, hip + 1.6], [chestF * 0.55, 0, hip + 4.6], belly * 1.04, belly * 0.86, body, 0, cloth);
  figure.limb([chestF * 0.55, 0, hip + 4.6], [chestF * 0.92, 0, chestZ - 2.4], belly * 0.86, chest * 0.88, body, 0, cloth);
  figure.limb([chestF, -chest * 0.52, chestZ - 1.2], [chestF, chest * 0.52, chestZ - 1.2], chest * 0.56, chest * 0.56, body, 0, cloth);
  if (!outfit.armor) figure.limb([chestF + 0.75, -0.95, chestZ - 2.9], [chestF + 0.75, 0.95, chestZ - 2.9], chest * 0.6, chest * 0.6, body, 0, cloth);
  figure.limb([chestF, 0, chestZ - 0.4], [chestF * 1.2 + 0.1, 0, chestZ + 2.6], 1.12, 0.98, costume.skin, 0, { part: 'hals', mat: 'skin' });
  if (robe) gown(rig);
  else skirt(rig);
  const waist = hip + 2.5;
  figure.loop([0.1, 0, waist], belly * 0.98, belly * 1.04, 0.72, robe ? GOLD : mix(LEATHER, '#2b1a18', 0.3), 0.3, {
    part: 'guertel', mat: robe ? 'metal' : 'leather', ink: 0.34, decal: (f, s) => (f > 0 && Math.abs(s) < 0.72 ? trimmed : null),
  });
  if (!robe && !outfit.mask) {
    // Kleine Gürteltasche an der Seite.
    figure.limb([-0.5, -belly * 1.24, waist - 1.5], [0.6, -belly * 1.26, waist - 1.5], 0.95, 0.95, '#8d5a34', 0.5, { part: 'beutel', mat: 'leather' });
    figure.limb([-0.6, -belly * 1.34, waist - 0.9], [0.7, -belly * 1.36, waist - 0.9], 0.62, 0.62, '#6d4226', 0.8, { part: 'lasche', mat: 'leather', ink: 0.26 });
  }
  if (outfit.mask) return;
  shoulders(rig, robe ? accent : GOLD);
  if (robe || pose.lean > 9) return;
  // Schärpe in der Farbe des Berufs, von der linken Schulter zur rechten Hüfte.
  figure.tube([[chestF - chest * 0.7, -chest * 0.6, chestZ - 0.3], [chestF + chest * 0.3, -chest * 0.62, chestZ + 0.1], [chestF + chest * 0.92, -chest * 0.1, chestZ - 2.4], [chestF * 0.6 + belly * 0.96, belly * 0.24, hip + 5], [belly * 0.62, belly * 0.86, hip + 3.3]], [0.62, 0.7, 0.66, 0.6, 0.66], accent, 0.55, { part: 'schaerpe', mat: 'cloth', ink: 0.3 });
}

/** Langes, unten weites Gewand mit hellem Saum. */
function gown({ figure, costume: { body }, outfit, build: { belly }, hip, pose }: Rig): void {
  const sway = pose.swing * 0.6;
  const cloth: Fabric = { part: 'rock', mat: 'cloth', soft: 0.8 };
  figure.limb([sway * 0.5, 0, hip * 0.5], [0, 0, hip + 1.2], 3.2, belly * 1.06, body, -0.1, cloth);
  figure.limb([sway, 0, 3.4], [sway * 0.5, 0, hip * 0.5], 3.9, 3.2, body, -0.1, cloth);
  for (const s of [-1.5, 1.5]) figure.limb([sway + 1.2, s, 2.6], [0.8, s * 0.6, hip - 2], 2.3, 1.2, body, -0.1, cloth);
  figure.loop([sway + 0.1, 0, 1.4], 3.1, 3.5, 0.7, outfit.trim, 0.2, { mat: 'cloth', part: 'saum', ink: 0.32 });
}

/** Zwei Lagen spitzer Blätter, jedes mit Mittelrippe. Sie schwingen mit den Beinen. */
function skirt({ figure, outfit, costume: { body, accent }, build: { belly }, hip, pose }: Rig): void {
  const count = 9;
  for (const [layer, length] of [[0, 5.4], [1, 3.9]] as const) {
    for (let i = 0; i < count; i += 1) {
      const angle = ((i + layer * 0.5) / count) * Math.PI * 2;
      const [f, s] = [Math.cos(angle), Math.sin(angle)];
      const sway = pose.swing * s * 1.5 - Math.abs(pose.swing) * 0.3;
      const front = layer === 1 && i === 0;
      const color = outfit.mask ? (layer ? '#454256' : '#353244') : front ? accent : layer === 0 ? mix(body, '#234a26', 0.34) : i % 2 === 0 ? '#b8903e' : mix(body, '#a9c45c', 0.4);
      const root: BodyPoint = [f * belly * 0.72, s * belly * 0.84, hip + 1.9];
      const mid: BodyPoint = [f * (belly + 0.4) + sway * 0.5, s * (belly + 0.7), hip + 1.6 - length * 0.5];
      const tip: BodyPoint = [f * (belly + 0.8) + sway, s * (belly + 1.3), hip + 1.4 - length];
      figure.tube([root, mid, tip], [0.95, 1.22, 0.14], color, layer * 0.45, { part: `blatt${layer}${i}`, mat: outfit.mask ? 'cloth' : 'leaf', ink: 0.3 });
    }
  }
}

/** Übereinanderliegende Blätter als Schulterschutz. */
function shoulders({ figure, build: { chest }, chest: [chestF, chestZ] }: Rig, color: string): void {
  for (const side of [-1, 1]) {
    for (const [i, reach, drop] of [[0, 2.9, 2.7], [1, 2.3, 1.3], [2, 1.5, 0.2]] as const) {
      figure.tube([[chestF - 0.4, side * chest * 0.62, chestZ + 0.5 - i * 0.05], [chestF + 0.1, side * (chest * 0.8 + reach * 0.5), chestZ + 0.2 - drop * 0.4 + i * 0.22], [chestF + 0.2, side * (chest * 0.72 + reach), chestZ - drop]], [0.9, 1.36 - i * 0.16, 0.16], mix(color, i === 1 ? '#7f9a3c' : '#ffffff', i * 0.14), 0.7 + i * 0.5, { part: `schulter${side}${i}`, mat: 'leaf', ink: 0.32 });
    }
  }
}

/** Schmales Gesicht, lange spitze Ohren, Zöpfe oder offenes Haar mit Blättern und Federn. */
function head(rig: Rig): void {
  const { skull: figure, build: { head: r }, outfit, costume: { skin }, look, head: [, z], flutter } = rig;
  const face: Fabric = { part: 'kopf', mat: 'skin', soft: 0.6 };
  const blush: Patch = { color: mix(skin, '#d9604e', 0.2), mat: 'skin', plain: true };
  const covered = DRAPED.has(outfit.hat) ? underHat(rig, r, z) : () => null;
  const twitch = flutter * 0.4;
  figure.ball([-0.1, 0, z + r * 0.16], r * 0.93, skin, 0, { ...face, decal: (f, s, up) => covered(f, s, up) ?? (f > 0 && Math.hypot(Math.abs(s) - r * 0.52, (up - z + r * 0.36) * 1.3) < r * 0.2 ? blush : null) });
  figure.limb([r * 0.2, 0, z - r * 0.1], [r * 0.38, 0, z - r * 0.62], r * 0.74, r * 0.4, skin, 0, face);
  if (figure.toward(1, 0) > -0.1) figure.limb([r * 0.88, 0, z - r * 0.02], [r * 1.04, 0, z - r * 0.26], r * 0.09, r * 0.13, mix(skin, '#c96a50', 0.14), 0.2, { part: 'nase', mat: 'skin', soft: 0.5, ink: 0.07 });
  for (const side of [-1, 1]) {
    const ear: Fabric = { part: `ohr${side}`, mat: 'skin', soft: 0.4, ink: 0.34 };
    figure.tube([[-0.1, side * r * 0.8, z - r * 0.1], [-0.5, side * r * 1.22, z + r * 0.22 + twitch * 0.4], [-1.5, side * r * 1.72, z + r * 0.68 + twitch]], [r * 0.24, r * 0.21, r * 0.04], skin, 0.7, ear);
    if (!outfit.mask) figure.ball([0.1, side * r * 0.96, z - r * 0.34], 0.42, GOLD, 1.2, { mat: 'metal', ink: 0.2, part: `ohrring${side}` });
  }
  hair(rig);
  if (outfit.mask) mask(rig);
  eyes(rig, { at: [r * 0.85, r * 0.4, z + r * 0.06], size: [0.8, 0.78], iris: look === 1 ? '#6d4524' : '#3f8a4a', brow: mix(rig.costume.hair, '#1f1418', 0.45), lift: 0.55, thick: 0.46, lashes: true, lid: mix(skin, '#7a3a34', 0.3) });
  mouth(rig, r * 0.78, z - r * 0.62, r * 0.2, skin, 0, '#b4544c');
  hat(rig);
  if (DRAPED.has(outfit.hat)) return;
  // Zwei Blätter und eine Feder hinter dem Ohr.
  for (const [i, back, side, up, color] of [[0, -3.6, 3, 4.4, LEAF], [1, -4.6, 2.2, 2.7, mix(LEAF, '#2f6a34', 0.3)], [2, -3, 3.9, 2.6, '#f7e9cc']] as const) {
    const wave = flutter * 0.35;
    figure.tube([[-0.8, r * 0.86, z + r * 0.42], [(back - 0.8) * 0.55, r * 0.86 + side * 0.5, z + r * 0.42 + up * 0.6], [back, r * 0.86 + side + wave, z + r * 0.42 + up]], [0.3, 0.98, 0.1], color, 1 + i * 0.2, { part: `schmuck${i}`, mat: 'leaf', ink: 0.28 });
  }
}

/** Haar in einzelnen Strähnen. Zöpfe mit Goldperlen bei der zweiten Spielart, sonst offen bis über die Schultern. */
function hair({ skull: figure, build: { head: r }, outfit, costume: { hair: color }, look, pose, head: [, z] }: Rig): void {
  const sway = Math.abs(pose.swing) * 0.9;
  const side2 = pose.swing * 0.5;
  const cap: Fabric = { part: 'haar', mat: 'hair', soft: 0.6 };
  const light = mix(color, '#f0c080', 0.2);
  if (outfit.hat === 'hood') {
    for (const side of [-1, 1]) figure.tube([[r * 0.66, side * r * 0.1, z + r * 0.86], [r * 0.74, side * r * 0.62, z + r * 0.42], [r * 0.52, side * r * 0.86, z - r * 0.3]], [0.8, 0.8, 0.3], color, 0.2, { ...cap, part: `scheitel${side}` });
    return;
  }
  figure.limb([-r * 0.3, 0, z + r * 0.3], [-r * 0.16, 0, z + r * 0.42], r * 0.98, r * 0.86, color, 0, cap);
  figure.limb([-r * 0.42, 0, z], [-r * 0.5, 0, z - r * 0.3], r * 0.82, r * 0.7, color, -0.2, cap);
  // Seitlich gescheitelt, die Stirn bleibt frei.
  for (const side of [-1, 1]) figure.tube([[r * 0.24, side * r * 0.1, z + r * 1], [r * 0.62, side * r * 0.52, z + r * 0.74], [r * 0.4, side * r * 0.9, z + r * 0.2], [r * 0.16, side * r * 0.94, z - r * 0.36]], [0.95, 0.9, 0.72, 0.3], light, 0.25, { ...cap, part: `scheitel${side}`, ink: 0.3 });
  const braids = look === 1;
  const spread = braids ? [-0.86, -0.52, -0.18, 0.18, 0.52, 0.86] : [-0.7, -0.24, 0.24, 0.7];
  spread.forEach((s, i) => {
    const back = -r * (0.78 + 0.2 * (1 - Math.abs(s)));
    const length = braids ? 8.6 + (i % 3) * 1.3 : 9.8 - Math.abs(s) * 2.6;
    const points: BodyPoint[] = [[back * 0.9, s * r * 0.86, z + r * 0.3], [back - 0.5, s * r * 1.08, z - length * 0.36], [back - 0.7 - sway * 0.6, s * r * 0.98 + side2 * 0.6, z - length * 0.72], [back - 0.5 - sway * 1.3, s * r * 0.78 + side2, z - length]];
    figure.tube(points, braids ? [0.8, 0.78, 0.7, 0.4] : [1.7, 1.7, 1.3, 0.3], i % 2 ? color : light, -0.2, { part: braids ? `zopf${i}` : 'mähne', mat: 'hair', soft: braids ? 0.3 : 0.5, ink: 0.32 });
    if (braids) figure.ball([back - 0.55 - sway * 0.9, s * r * 0.86 + side2 * 0.8, z - length * 0.86], 0.72, GOLD, 0.1, { part: `perle${i}`, mat: 'metal', ink: 0.24 });
  });
  // Dünne Zöpfe vor den Schultern.
  for (const side of [-1, 1]) {
    const end: BodyPoint = [1.5 + side2 * side * 0.4, side * (r * 0.86 + 0.4), z - (braids ? 8.4 : 6.6)];
    figure.tube([[r * 0.24, side * r * 0.9, z - r * 0.1], [r * 0.3, side * r * 0.98, z - r * 0.9], end], [0.6, 0.62, 0.34], color, 0.5, { part: `strähne${side}`, mat: 'hair', ink: 0.28 });
    figure.ball([end[0], end[1], end[2] + 0.7], 0.6, GOLD, 0.8, { part: `spange${side}`, mat: 'metal', ink: 0.22 });
  }
}

/** Kopfschmuck statt Mützen, damit Haar und Ohren sichtbar bleiben. */
function hat(rig: Rig): void {
  const { skull: figure, build: { head: r }, outfit, pose, head: [, z] } = rig;
  const { hatColor, trim } = outfit;
  const brow = z + r * 0.62;
  const circlet = (color: string, thick = 0.5): void => figure.loop([-0.1, 0, brow], r * 0.98, r * 1, thick, color, 0.7, { mat: color === GOLD ? 'metal' : 'cloth', ink: 0.28 }, 0.3);
  const wind = Math.abs(pose.swing) * 0.6;
  switch (outfit.hat) {
    case 'cap':
      circlet(hatColor);
      // Zwei lange Federn, schräg nach hinten gesteckt.
      for (const [i, s, back, up, color] of [[0, -1.8, -5.2, 5.6, hatColor], [1, -2.7, -6, 3.8, '#f7e9cc']] as const) figure.tube([[-1.4, s, brow], [back * 0.55, s * 1.3, brow + up * 0.66], [back - wind * 0.4, s * 1.7, brow + up]], [0.34, 1, 0.12], color, 0.8, { part: `feder${i}`, mat: 'leaf', ink: 0.28 });
      break;
    case 'band':
      circlet(hatColor, 0.62);
      for (const s of [-0.8, 0.8]) figure.tube([[-r * 1.04, s, brow], [-r * 1.3 - wind, s * 1.8, brow - 2.6], [-r * 1.36 - wind * 1.5, s * 2.4, brow - 5.2]], [0.5, 0.75, 0.3], hatColor, 0.3, { part: `band${s}`, mat: 'cloth', ink: 0.28 });
      break;
    case 'helmet':
      // Offener Helm mit goldenem Kamm und Flügeln, das Haar fällt darunter heraus.
      figure.limb([-0.5, 0, z + r * 0.42], [-0.6, 0, z + r * 0.62], r * 1.06, r * 0.94, hatColor, 0.6, { part: 'hut', mat: 'metal', decal: (_, s) => (Math.abs(s) < 0.5 ? { color: rgb(GOLD), mat: 'metal' } : null) });
      figure.loop([-0.2, 0, brow - 0.3], r * 1.06, r * 1.08, 0.5, GOLD, 0.9, { mat: 'metal', ink: 0.28 }, 0.4);
      for (const side of [-1, 1]) figure.tube([[0.2, side * r * 1.02, z + r * 0.42], [-0.9, side * (r * 1.18), z + r * 1.1], [-2.6, side * (r * 1.3), z + r * 1.7]], [0.5, 1.05, 0.12], GOLD, 1, { part: `fluegel${side}`, mat: 'leaf', ink: 0.3 });
      break;
    case 'top':
      circlet(GOLD);
      figure.limb([-r * 0.34, 0, z + r * 1.1], [-r * 0.46, 0, z + r * 1.52], r * 0.52, r * 0.62, rig.costume.hair, 0.5, { part: 'dutt', mat: 'hair' });
      figure.loop([-r * 0.38, 0, z + r * 1.18], r * 0.46, r * 0.46, 0.46, hatColor, 0.8, { mat: 'cloth', ink: 0.26 });
      figure.limb([-r * 0.4, -r * 0.95, z + r * 1.62], [-r * 0.5, r * 0.95, z + r * 1.36], 0.26, 0.26, trim, 0.9, { part: 'nadel', mat: 'metal', ink: 0.24 });
      break;
    case 'mitre':
      circlet(GOLD);
      // Kranz aufrechter Blätter.
      for (const s of [-1, -0.5, 0, 0.5, 1]) figure.tube([[r * 0.8 - Math.abs(s) * 2, s * r * 0.76, brow + 0.2], [r * 0.86 - Math.abs(s) * 2.3, s * r * 0.96, brow + 2.9 - Math.abs(s)], [r * 0.7 - Math.abs(s) * 2.6, s * r * 1.12, brow + 6 - Math.abs(s) * 2.2]], [0.6, 0.98, 0.12], outfit.trim, 1, { part: `krone${s}`, mat: 'leaf', ink: 0.28 });
      break;
    default:
      drawHat(rig, r * 1.04, outfit.hat === 'pointed' ? z - 0.3 : z + 0.2);
  }
}

export const SYLVARIS: Anatomy = { torso, head };
