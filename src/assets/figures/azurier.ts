import { mix, rgb } from '../kit/color';
import { eyes, goggles, mask, mouth } from './faces';
import { drawHat, hidesBrows, underHat } from './heads';
import type { Patch } from './relief';
import type { Anatomy, Rig } from './rig';
import type { BodyPoint, Fabric } from './skeleton';

const LEATHER = '#96613a';
const STRAP = '#5b3622';
const BRASS = rgb('#e0ab45');
const APRONLESS = new Set(['hood', 'mitre']);

const leather = (color: string, plain = false): Patch => ({ color: rgb(color), mat: 'leather', plain });
const STITCH: Patch = { color: rgb('#e6bd84'), mat: 'plain', plain: true };
const BUCKLE: Patch = { color: BRASS, mat: 'metal' };

/** Klein und stämmig: rundes Bäuchlein, Hemd, Weste, Lederschürze und Werkzeuggürtel. */
function torso(rig: Rig): void {
  const { figure, outfit, costume, build, hip, chest: [chestF, chestZ], pose } = rig;
  const { belly, chest } = build;
  const { robe, body } = costume;
  const plainCoat = robe || outfit.mask !== undefined || outfit.armor !== undefined;
  const bib = !plainCoat && !APRONLESS.has(outfit.hat);
  const cloth: Fabric = { part: 'rumpf', mat: 'cloth', soft: 0.8 };
  const shirt: Patch = { color: rgb(costume.shirt), mat: 'cloth' };
  const apron = leather(outfit.cloth === '#f3e4c8' ? '#c9503c' : LEATHER);
  const pocket = leather(outfit.cloth === '#f3e4c8' ? '#b04334' : '#855230');
  const strap = leather(STRAP);
  const button: Patch = { color: rgb(outfit.trim), mat: 'metal' };
  const height = chestZ - hip;
  const decal = (f: number, s: number, z: number): Patch | null => {
    const up = z - hip;
    const lean = chestF * Math.min(1, Math.max(0, up / height));
    const front = f - lean;
    const wide = Math.abs(s);
    if (up > height - 0.7 + wide * 0.12) return shirt;
    if (robe) {
      // Mantel mit durchgehender heller Knopfleiste.
      if (front > 0 && wide < 0.62) return { color: rgb(outfit.trim), mat: 'cloth' };
      return null;
    }
    if (!bib) return front > 0 && wide < 0.42 && up % 1.9 < 0.8 && !outfit.mask ? button : null;
    // Offene Weste über dem Hemd, darüber die Schürze mit Latz, Tasche und Naht.
    const waist = up < 3.4;
    const edge = waist ? 4 : 2.7 - (up - 3.4) * 0.14;
    if (front > 0 && wide < edge && up < height - 2.6) {
      if (up > 3.9 && up < 5.7 && wide < 1.5) return up > 5.3 ? strap : pocket;
      if (edge - wide > 0.34 && edge - wide < 0.62 && (up * 1.3) % 1 < 0.5) return STITCH;
      return apron;
    }
    if (up > 3 && Math.abs(wide - 2.45) < 0.5 && front > 0) return strap;
    if (front < 0 && Math.abs(wide - Math.max(0.2, (up - 2.4) * 0.52)) < 0.5) return strap;
    return front > 0 && wide < 3.1 ? shirt : null;
  };
  if (robe) {
    // Schwere Robe, die unten weit ausschwingt.
    const sway = pose.swing * 0.5;
    figure.limb([0, 0, hip + 1.6], [chestF, 0, chestZ - chest * 0.62], belly * 0.98, chest * 0.98, body, 0, { ...cloth, decal });
    figure.limb([sway, 0, 4], [0, 0, hip + 2], belly * 1.06, belly * 0.98, body, 0, cloth);
    figure.loop([sway, 0, 1.7], belly * 0.84, belly * 0.84, 0.95, outfit.trim, 0.3, { mat: 'cloth', part: 'saum' });
  } else {
    figure.limb([0.3, 0, hip + 2], [chestF * 0.7 + 0.2, 0, hip + 3.4], belly * 0.98, belly * 0.95, body, 0, { ...cloth, decal });
    figure.limb([chestF * 0.7, 0, hip + 3.4], [chestF, 0, chestZ - chest * 0.55], belly * 0.95, chest * 0.86, body, 0, cloth);
    figure.limb([0, -1.6, hip + 0.2], [0, 1.6, hip + 0.2], belly * 0.66, belly * 0.66, costume.thigh, -0.3, { part: 'hosenboden', mat: 'cloth', soft: 0.8 });
  }
  figure.limb([chestF * 0.98, -1.9, chestZ - 1.5], [chestF * 0.98, 1.9, chestZ - 1.5], chest * 0.6, chest * 0.6, body, 0, cloth);
  // Umgeschlagener Hemdkragen.
  if (!plainCoat) for (const side of [-1, 1]) figure.limb([chestF + 1.5, side * 0.5, chestZ + 0.5], [chestF + 2.3, side * 2, chestZ - 0.9], 0.95, 0.5, costume.shirt, 0.9, { part: `kragen${side}`, mat: 'cloth', ink: 0.3 });
  if (bib) for (const s of [-1.7, 0, 1.7]) {
    // Unterer Teil der Schürze, er schwingt mit den Beinen.
    const kick = pose.swing * Math.sign(s) * 0.9;
    figure.limb([belly * 0.72, s, hip + 0.8], [belly * 0.8 + kick, s * 1.18, hip - 2.6], 1.5, 1.15, apron.color, 0.3, { part: 'schurz', mat: 'leather', soft: 0.75 });
  }
  belt(rig, plainCoat && robe ? outfit.trim : STRAP);
}

/** Gürtel mit Messingschnalle, Tasche und Werkzeug. */
function belt({ figure, build: { belly }, hip, costume, outfit, pose }: Rig, color: string): void {
  const z = hip + 1.7;
  const back = belly * 0.92;
  figure.loop([0.2, 0, z], back, back, 0.74, color, 0.35, {
    mat: 'leather', part: 'guertel', ink: 0.36, decal: (f, s) => (f > 0 && Math.abs(s) < 0.95 ? BUCKLE : null),
  });
  if (costume.robe || outfit.armor) return;
  // Pralle Tasche rechts, daraus schauen Schraubenschlüssel und Hammerstiel.
  const swing = pose.swing * 0.35;
  const bag: Fabric = { part: 'tasche', mat: 'leather', soft: 0.5 };
  const at = (f: number, s: number, up: number): BodyPoint => [f + swing, back * 0.94 + s, z + up];
  figure.limb(at(-0.7, 0.5, -1.7), at(1.1, 0.5, -1.7), 1.25, 1.25, '#a8683a', 0.4, bag);
  figure.limb(at(-0.7, 0.5, -0.6), at(1.1, 0.5, -0.6), 1.2, 1.2, '#a8683a', 0.4, bag);
  figure.limb(at(-0.9, 0.9, -0.5), at(1.3, 0.9, -0.5), 0.86, 0.86, '#8a5230', 0.8, { part: 'lasche', mat: 'leather', ink: 0.3 });
  figure.limb(at(-0.7, 0.3, 0.2), at(-0.9, 0.5, 2.6), 0.42, 0.42, '#aeb8c8', 0.4, { part: 'schluessel', mat: 'metal', ink: 0.3, soft: 0.3 });
  for (const o of [-0.55, 0.55]) figure.limb(at(-0.9, 0.5, 2.6), at(-0.9 + o, 0.5, 3.6), 0.44, 0.36, '#cdd6e2', 0.4, { part: 'schluessel', mat: 'metal', ink: 0.3, soft: 0.3 });
  figure.limb(at(0.9, 0.3, 0.2), at(1.1, 0.6, 2), 0.46, 0.42, '#c98a4c', 0.4, { part: 'stiel', mat: 'wood', ink: 0.3 });
  figure.limb([-back * 0.3, -back * 0.98, z - 1.9], [back * 0.2, -back * 1.02, z - 1.6], 1.05, 1, '#8a5230', 0.4, { part: 'beutel', mat: 'leather' });
}

const GOGGLED = new Set(['pick', 'book', 'hammer']);

/** Großer runder Kopf mit langen spitzen Ohren und Knollennase. */
function head(rig: Rig): void {
  const { skull: figure, build: { head: r }, outfit, costume: { skin, hair }, look, head: [, z], pose, flutter } = rig;
  const pink = mix(skin, '#f29aa8', 0.34);
  const inner: Patch = { color: mix(skin, '#c97a9a', 0.42), mat: 'skin', plain: true };
  const face: Fabric = { part: 'kopf', mat: 'skin', soft: 0.75 };
  const covered = underHat(rig, r, z);
  const hairy = outfit.hat !== 'hood' && !outfit.mask;
  const strands: Patch = { color: rgb(hair), mat: 'hair', plain: true };
  const droop = flutter * 0.5 - pose.bob * 0.35;
  figure.limb([-0.5, 0, z + 0.9], [-0.1, 0, z], r * 0.97, r * 0.95, skin, 0, {
    ...face, decal: (pf, s, pz) => (Math.abs(s) < r * 1.04 ? covered(pf, s, pz) : null) ?? (hairy && pf < -r * 0.34 && pf + r * 0.1 < (pz - z) * 0.3 && Math.abs(s) < r * 1.02 && pz > z - r * 0.34 ? strands : null) ?? (Math.abs(s) > r * 1.04 && pf > -0.4 - (Math.abs(s) - r) * 0.3 && Math.abs(pz - z - 0.4 - (Math.abs(s) - r) * 0.55) < 0.75 ? inner : null),
  });
  // Pausbacken, Kinn und Nase gehören zum selben weichen Körper.
  figure.limb([r * 0.3, -r * 0.34, z - r * 0.38], [r * 0.3, r * 0.34, z - r * 0.38], r * 0.62, r * 0.62, skin, 0, face);
  if (look !== 1) figure.ball([r * 0.42, 0, z - r * 0.66], r * 0.4, skin, 0, face);
  if (figure.toward(1, 0) > -0.2) {
    const nose: Fabric = { part: 'nase', mat: 'skin', soft: 0.6, ink: 0.26 };
    figure.limb([r * 0.92, 0, z + r * 0.06], [r * 1.08, 0, z - r * 0.12], r * 0.12, r * 0.21, pink, 0.2, nose);
    for (const side of [-1, 1]) figure.ball([r * 1, side * r * 0.17, z - r * 0.15], r * 0.11, pink, 0.2, nose);
  }
  for (const side of [-1, 1]) {
    figure.limb([-0.3, side * r * 0.86, z - 0.2], [-0.7, side * r * 1.32, z + 0.9 + droop * 0.5], r * 0.36, r * 0.27, skin, 0, face);
    figure.limb([-0.7, side * r * 1.32, z + 0.9 + droop * 0.5], [-1.7, side * r * 1.92, z + 2.6 + droop], r * 0.27, r * 0.05, skin, 0, face);
  }
  hairdo(rig);
  if (outfit.mask) mask(rig);
  eyes(rig, { at: [r * 0.84, r * 0.37, z + r * 0.18], size: [1.16, 1.36], iris: '#7a4a2c', brow: mix(hair, '#2a2030', look === 0 ? 0.25 : 0.4), lift: 0.95, thick: hidesBrows(outfit.hat) ? 0 : 0.72, lid: mix(skin, '#24386a', 0.22) });
  if (look !== 1) mouth(rig, r * 0.94, z - r * 0.5, r * 0.38, skin, pose.hand && outfit.motion === 'raise' ? 0.8 : 0);
  drawHat(rig, r, z);
  if (GOGGLED.has(outfit.tool)) {
    if (outfit.tool === 'book') goggles(rig, z + r * 0.16, 1.7);
    else if (outfit.hat !== 'helmet') goggles(rig, z + r * 0.68, 1.6, r * 0.36, r * 0.8);
  }
}

/** Haarkranz, Vollbart oder Dutt, je nach Aussehen. */
function hairdo({ skull: figure, build: { head: r }, outfit, costume: { hair }, look, head: [, z], pose }: Rig): void {
  const strand: Fabric = { part: 'haar', mat: 'hair', soft: 0.6 };
  if (outfit.hat !== 'hood') {
    for (const s of [-0.78, -0.42, 0, 0.42, 0.78]) {
      const back = -Math.sqrt(Math.max(0, 1 - s * s)) * r * 0.86;
      figure.limb([back, s * r * 0.98, z + r * 0.16], [back * 1.06, s * r * 1.02, z - r * (0.42 + (Math.abs(s) < 0.1 ? 0.14 : 0))], r * 0.24, r * 0.12, hair, 0.1, strand);
    }
    if (look === 2) {
      figure.limb([-r * 0.98, 0, z + r * 0.2], [-r * 1.24, 0, z + r * 0.36], 1.5, 2, hair, 0, { part: 'dutt', mat: 'hair' });
      figure.loop([-r * 1.02, 0, z + r * 0.24], 0.6, 1.4, 0.4, '#d8573f', 0.2, { mat: 'cloth', ink: 0.2 });
    }
  }
  if (look !== 1) return;
  // Voller Bart in Strähnen, der beim Gehen nachschwingt.
  const beard: Fabric = { part: 'bart', mat: 'hair', soft: 0.6 };
  const swing = pose.swing * 0.3;
  for (const s of [-0.72, -0.38, 0, 0.38, 0.72]) {
    const front = Math.sqrt(1 - s * s) * r * 0.86;
    figure.limb([front * 0.92, s * r * 0.92, z - r * 0.4], [front * 0.98, s * r * 0.66 + swing, z - r * (1.2 - Math.abs(s) * 0.55)], r * 0.25, r * 0.11, hair, 0.3, beard);
  }
  for (const side of [-1, 1]) figure.limb([r * 1.02, side * 0.35, z - r * 0.42], [r * 0.84, side * r * 0.52, z - r * 0.56], r * 0.15, r * 0.06, mix(hair, '#ffffff', 0.12), 0.8, { part: `schnurrbart${side}`, mat: 'hair', ink: 0.26 });
}

export const AZURIER: Anatomy = { torso, head };
