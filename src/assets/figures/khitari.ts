import { css, mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import { goggles, mask } from './faces';
import { drawHat, underHat } from './heads';
import type { Hat } from './outfits';
import type { Patch } from './relief';
import type { Anatomy, Rig } from './rig';
import type { BodyPoint, Fabric } from './skeleton';

const DARK = '#3f241a';
const STRIPE = '#eda93a';

/** Flache Kappen sitzen weiter hinten und decken weniger ab, `undefined` lässt den Kopf frei. */
const SMALL: Partial<Record<Hat, number>> = { cap: 9, top: 9, mitre: 9, helmet: 9, band: 9 };

/** Hinterleib: Lage nach hinten, Höhe über der Hüfte, Halbmesser. */
const ABDOMEN = [[-1.6, 0.3, 1.5], [-3.2, -0.8, 2.6], [-5, -2.3, 3.05], [-6.6, -4.1, 2.7], [-7.8, -5.9, 1.8], [-8.6, -7.5, 0.5]] as const;

/** Schmaler Leib mit kurzer Weste, Kapuzentuch, gestreiftem Hinterleib und Flügeln. */
function torso(rig: Rig): void {
  const { figure, outfit, costume, build, hip, chest: [chestF, chestZ], pose, flutter } = rig;
  const { belly, chest } = build;
  const { body, accent, robe, skin } = costume;
  const height = chestZ - hip;
  // Der Hinterleib atmet und pendelt beim Gehen.
  const wag = pose.swing * 0.55;
  const breath = 1 + flutter * 0.02;
  const stripe: Patch = { color: rgb(DARK), mat: 'shell', plain: true };
  const tail: Fabric = { part: 'hinterleib', mat: 'shell', soft: 0.8, decal: (f, s, z) => {
    const along = -f * 0.74 - (z - hip) * 0.67 + Math.abs(s - wag) * 0.12;
    return along > 1.8 && (along * 0.42 + 0.1) % 1 < 0.46 ? stripe : null;
  } };
  ABDOMEN.forEach(([f, z, r], i) => {
    const next = ABDOMEN[i + 1];
    if (next) figure.limb([f, wag * i * 0.22, hip + z], [next[0], wag * (i + 1) * 0.22, hip + next[1]], r * breath, next[2] * breath, STRIPE, -0.3, tail);
  });
  const seam: Patch = { color: mix(body, '#f0cf96', 0.42), mat: 'plain', plain: true };
  const inlay: Patch = { color: mix(body, '#2c1a16', 0.3), mat: 'leather' };
  const cloth: Fabric = { part: 'rumpf', mat: robe ? 'cloth' : 'leather', soft: 0.6, decal: (f, s, z) => {
    const up = z - hip;
    const front = f - chestF * Math.min(1, up / height);
    if (robe) return front > 0 && Math.abs(s) < 0.46 ? { color: rgb(outfit.trim), mat: 'cloth' } : null;
    if (front > 0 && Math.abs(s) < 0.8 && up > 2.6) return (up * 0.9) % 1 < 0.3 ? seam : inlay;
    return Math.abs(Math.abs(s) - 1.7) < 0.14 && (up * 1.4) % 1 < 0.55 ? seam : null;
  } };
  figure.limb([0, 0, hip], [chestF * 0.4, 0, hip + 2.6], belly * 0.92, belly * 0.74, robe ? body : skin, 0, robe ? cloth : { part: 'taille', mat: 'shell' });
  figure.limb([chestF * 0.4, 0, hip + 2.4], [chestF, 0, chestZ - 1.9], belly * 0.86, chest * 0.9, body, 0, cloth);
  figure.limb([chestF, -chest * 0.42, chestZ - 1.5], [chestF, chest * 0.42, chestZ - 1.5], chest * 0.66, chest * 0.66, body, 0, cloth);
  figure.limb([chestF, 0, chestZ - 0.4], [chestF * 1.1 + 0.2, 0, chestZ + 2.2], 0.86, 0.8, mix(skin, '#6b3216', 0.3), 0, { part: 'hals', mat: 'shell' });
  if (robe) {
    const sway = pose.swing * 0.5;
    figure.limb([sway + 0.2, 0, 3.6], [0, 0, hip + 1.4], 3, belly * 0.95, body, 0.1, cloth);
    figure.loop([sway + 0.2, 0, 1.5], 2.5, 2.6, 0.62, outfit.trim, 0.3, { mat: 'cloth', part: 'saum', ink: 0.3 });
  } else loincloth(rig);
  figure.loop([0.2, 0, hip + 1.9], belly * 0.94, belly * 1, 0.62, outfit.trim, 0.3, {
    part: 'guertel', mat: 'leather', ink: 0.32, decal: (f, s) => (f > 0 && Math.abs(s) < 0.66 ? { color: rgb('#e0ab45'), mat: 'metal' } : null),
  });
  if (!robe && !outfit.armor) {
    figure.limb([-0.5, belly * 1.36, hip + 0.3], [0.8, belly * 1.38, hip + 0.3], 1.1, 1.05, '#80502f', 0.4, { part: 'beutel', mat: 'leather' });
    figure.limb([-0.6, belly * 1.5, hip + 1], [0.9, belly * 1.52, hip + 1], 0.66, 0.66, '#623a22', 0.7, { part: 'lasche', mat: 'leather', ink: 0.26 });
  }
  // Das Halstuch trägt die Farbe des Berufs und liegt in Falten über den Schultern.
  const scarf: Fabric = { part: 'tuch', mat: 'cloth', soft: 0.2 };
  figure.loop([chestF, 0, chestZ + 0.1], 1.3, 1.7, 0.92, accent, 0.3, { ...scarf, soft: 0.2 }, -0.3);
  figure.limb([chestF + 1.7, 0, chestZ - 0.2], [chestF + 2.3, pose.swing * 0.2, chestZ - 2.9], 1.25, 0.24, accent, 0.4, scarf);
  figure.limb([chestF - 1.6, 0, chestZ + 0.2], [chestF - 2.5, 0, chestZ - 1.6], 1.4, 0.5, accent, 0.2, scarf);
  for (const side of [-1, 1]) wings(rig, side);
}

/** Schurz aus zwei Lagen mit ausgefranstem Saum. */
function loincloth({ figure, costume: { body, accent }, build: { belly }, hip, pose }: Rig): void {
  const count = 8;
  for (let i = 0; i < count; i += 1) {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    const [f, s] = [Math.cos(angle), Math.sin(angle)];
    // Hinten bleibt Platz für den Hinterleib.
    if (f < -0.7) continue;
    const sway = pose.swing * s * 1.2;
    const length = 4.2 + (i % 3) * 0.7;
    figure.tube([[f * belly * 0.7, s * belly * 0.76, hip + 1.9], [f * (belly + 0.35) + sway * 0.5, s * (belly + 0.4), hip - length * 0.35], [f * (belly + 0.6) + sway, s * (belly + 0.8), hip + 1.2 - length]], [0.9, 1.05, 0.34], mix(body, i % 2 ? '#a87848' : '#3a221c', 0.18), 0.1, { part: `schurz${i}`, mat: 'cloth', ink: 0.28 });
  }
  figure.tube([[belly * 0.8, 0, hip + 1.8], [belly + 0.7, 0, hip - 0.8], [belly + 0.9 + Math.abs(pose.swing) * 0.3, 0, hip - 3.4]], [0.86, 1.05, 0.7], accent, 0.5, { part: 'zunge', mat: 'cloth', ink: 0.3 });
}

/** Je Seite ein großer und ein kleiner durchscheinender Flügel, die beim Gehen schwirren. */
function wings({ figure, hip, chest: [chestF, chestZ], flutter }: Rig, side: number): void {
  const root: BodyPoint = [chestF - 2, side * 1, chestZ - 0.8];
  for (const [far, drop, width, open, bias] of [[-6.2, -7.4, 2.6, 3.4, -0.4], [-6.6, -5.6, 3.5, 6.2, 0]] as const) {
    const tip: BodyPoint = [far - flutter * 0.9, side * (open + flutter * 2), hip + drop + flutter * 1.7];
    figure.sheet([root, tip, [(root[0] + tip[0]) / 2 - 1.4, (root[1] + tip[1]) / 2 + side * width * 0.5, (root[2] + tip[2]) / 2]], ([a, b], ctx) => { if (a && b) wing(ctx, a, b, width); }, 0.5 + bias);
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
    ctx.bezierCurveTo(length * 0.22, -width * 0.5, length * 0.7, -width * 1.45, length * 0.98, -width * 0.34);
    ctx.bezierCurveTo(length * 1.1, width * 0.5, length * 0.62, width * 1.35, 0, 0);
    ctx.closePath();
  };
  const shine = ctx.createLinearGradient(0, -width, length, width);
  shine.addColorStop(0, 'rgba(255,240,206,0.86)');
  shine.addColorStop(0.35, 'rgba(206,236,240,0.7)');
  shine.addColorStop(0.65, 'rgba(236,214,240,0.72)');
  shine.addColorStop(1, 'rgba(204,240,226,0.84)');
  blade();
  ctx.fillStyle = shine;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Adern: zwei Längsadern und feine Verzweigungen, dazu ein Lichtstreif.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(length * 0.3, -width * 0.42);
  ctx.quadraticCurveTo(length * 0.6, -width * 0.86, length * 0.86, -width * 0.42);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,78,62,0.62)';
  ctx.lineWidth = 0.28;
  ctx.beginPath();
  for (const bow of [-0.62, -0.12, 0.42]) {
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.5, width * bow * 1.1, length * 0.98, width * bow * 0.6);
  }
  for (const [k, from, to] of [[0.42, -0.36, -0.06], [0.62, -0.06, 0.3], [0.76, -0.46, -0.04]] as const) {
    ctx.moveTo(length * k, width * from);
    ctx.lineTo(length * (k + 0.05), width * to);
  }
  ctx.stroke();
  ctx.restore();
  blade();
  ctx.strokeStyle = 'rgba(92,56,44,0.92)';
  ctx.lineWidth = 0.42;
  ctx.stroke();
  ctx.restore();
}

/** Großer glatter Kopf mit spitzem Kinn, dunklen Facettenaugen und gegliederten Fühlern. */
function head(rig: Rig): void {
  const { skull: figure, ctx, build: { head: r }, outfit, costume: { skin }, pose, head: [, z], flutter } = rig;
  const face: Fabric = { part: 'kopf', mat: 'shell', soft: 0.7 };
  const covered = underHat(rig, r, z, SMALL[outfit.hat]);
  const speck: Patch = { color: mix(skin, '#8a4a1c', 0.4), mat: 'shell', plain: true };
  figure.limb([-r * 0.16, 0, z + r * 0.2], [r * 0.1, 0, z], r * 0.98, r * 0.92, skin, 0, {
    ...face, decal: (f, s, up) => covered(f, s, up) ?? (up > z + r * 0.62 && Math.hypot(((f + 20) % 1.7) - 0.85, ((s + 20) % 1.9) - 0.95) < 0.17 ? speck : null),
  });
  figure.limb([r * 0.3, 0, z - r * 0.3], [r * 0.62, 0, z - r * 0.78], r * 0.62, r * 0.26, skin, 0, face);
  if (outfit.mask) mask(rig);
  const front = figure.toward(1, 0);
  for (const side of [-1, 1]) {
    const open = figure.toward(0.66, side * 0.75);
    if (open < -0.1) continue;
    figure.mark([r * 0.66, side * r * 0.62, z + r * 0.06], (x, y) => eye(ctx, x, y, r * 0.4 * Math.min(1, 0.5 + open * 0.6), r * 0.52, front > 0.9 ? side * 0.3 : 0.12, rig.blink ? skin : null), outfit.hat === 'straw' ? 0.7 : 1.9);
  }
  if (front > 0) figure.mark([r * 0.86, 0, z - r * 0.72], (x, y) => {
    // Kleiner Mund mit zwei Kieferzangen.
    ctx.strokeStyle = css(mix(skin, DARK, 0.85));
    ctx.lineWidth = 0.42;
    ctx.beginPath();
    ctx.arc(x, y - 0.9, 1.05 * (0.5 + front * 0.5), 0.45, Math.PI - 0.45);
    ctx.moveTo(x, y + 0.2);
    ctx.lineTo(x, y + 0.8);
    ctx.stroke();
  }, 1.4);
  hat(rig);
  const goggled = outfit.hat === 'band' || outfit.tool === 'hammer' || outfit.tool === 'pick';
  if (goggled) goggles(rig, z + r * 0.7, 1.35, r * 0.36, r * 0.72);
  for (const side of [-1, 1]) {
    // Gegliedert, nach außen und hinten gebogen. Sie wippen beim Gehen nach.
    const sway = pose.bob * 0.5 + flutter * 0.5 - pose.swing * side * 0.2;
    const joints: readonly BodyPoint[] = [
      [r * 0.42, side * r * 0.3, z + r * 0.8], [r * 0.62, side * r * 0.5, z + r * 1.4], [r * 0.6 - sway * 0.3, side * r * 0.78, z + r * 1.84], [r * 0.38 - sway * 0.7, side * r * 1.08, z + r * 2.1], [r * 0.06 - sway * 1.2, side * r * 1.4, z + r * 2.14 + sway * 0.4],
    ];
    figure.tube(joints, [0.5, 0.42, 0.44, 0.5, 0.42], '#a4561f', 1.4, { part: `fuehler${side}`, mat: 'shell', soft: 0.3, ink: 0.3, decal: (_, __, up) => ((up * 0.9) % 1 < 0.26 ? { color: rgb('#6b3216'), mat: 'shell', plain: true } : null) });
    figure.ball([joints[0]?.[0] ?? 0, side * r * 0.3, z + r * 0.8], 0.72, mix(skin, '#8a4a1c', 0.4), 1.2, { part: `ansatz${side}`, mat: 'shell', ink: 0.26 });
  }
}

/** Glänzendes dunkles Auge mit rötlichem Grund und feinen Facetten. `lid` schließt es. */
function eye(ctx: Ctx, x: number, y: number, w: number, h: number, turn: number, lid: string | null): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  dab(ctx, 0, 0, w + 0.32, h + 0.32, 0, '#2a1410');
  if (lid) {
    dab(ctx, 0, 0, w, h, 0, css(mix(lid, '#6b3216', 0.24)));
    ctx.strokeStyle = '#3a1c14';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.ellipse(0, h * 0.1, w * 0.9, h * 0.3, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const deep = ctx.createLinearGradient(0, -h, 0, h);
  deep.addColorStop(0, '#24100e');
  deep.addColorStop(0.55, '#4a1d14');
  deep.addColorStop(1, '#a34a22');
  dab(ctx, 0, 0, w, h, 0, deep);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,190,120,0.16)';
  ctx.lineWidth = 0.16;
  ctx.beginPath();
  for (let i = -4; i <= 4; i += 1) {
    ctx.moveTo(i * 0.7 - h, -h);
    ctx.lineTo(i * 0.7 + h, h);
    ctx.moveTo(i * 0.7 + h, -h);
    ctx.lineTo(i * 0.7 - h, h);
  }
  ctx.stroke();
  ctx.restore();
  dab(ctx, -w * 0.32, -h * 0.42, w * 0.3, h * 0.24, -0.4, '#fff2d6');
  dab(ctx, w * 0.3, h * 0.42, w * 0.22, h * 0.1, -0.4, 'rgba(255,214,150,0.7)');
  ctx.restore();
}

/** Flache Kopfbedeckungen, die Augen und Fühler frei lassen. */
function hat(rig: Rig): void {
  const { skull: figure, build: { head: r }, outfit, head: [, z] } = rig;
  const { hatColor, trim } = outfit;
  const top = z + r * 0.7;
  const dark = mix(hatColor, '#20142c', 0.34);
  switch (outfit.hat) {
    case 'cap':
      figure.limb([-r * 0.44, 0, top], [-r * 0.5, 0, top + r * 0.14], r * 0.84, r * 0.7, hatColor, 0.5, { part: 'hut', mat: 'cloth', flat: 0.8 });
      figure.loop([-r * 0.32, 0, top - r * 0.14], r * 0.74, r * 0.86, 0.5, dark, 0.7, { mat: 'cloth', ink: 0.26 }, 0.6);
      break;
    case 'band':
      figure.limb([-r * 0.24, 0, top - r * 0.22], [-r * 0.28, 0, top - r * 0.12], r * 0.94, r * 0.9, hatColor, 0.3, { part: 'hut', mat: 'cloth', decal: (f, s) => ((f * 1.3 + s + 20) % 2 < 0.36 ? { color: mix(hatColor, '#ffffff', 0.4), mat: 'cloth', plain: true } : null) });
      break;
    case 'helmet':
      figure.limb([-r * 0.24, 0, top - r * 0.12], [-r * 0.28, 0, top + r * 0.1], r * 0.98, r * 0.84, hatColor, 0.4, { part: 'hut', mat: 'metal' });
      figure.loop([-r * 0.16, 0, top - r * 0.16], r * 0.92, r * 0.98, 0.56, dark, 0.7, { mat: 'metal', ink: 0.28 }, 0.6);
      figure.tube([[r * 0.42, 0, top + r * 0.62], [r * 0.3, 0, top + r * 1.1], [-r * 0.2, 0, top + r * 1.4]], [0.85, 0.7, 0.16], trim, 1.2, { part: 'horn', mat: 'shell', ink: 0.3 });
      break;
    case 'top':
      figure.limb([-r * 0.34, 0, top + r * 0.1], [-r * 0.42, 0, top + r * 0.7], r * 0.64, r * 0.52, hatColor, 0.6, { part: 'hut', mat: 'cloth', decal: (_, __, up) => (up < top + r * 0.34 ? { color: rgb(trim), mat: 'cloth' } : null) });
      break;
    case 'mitre':
      figure.loop([-r * 0.16, 0, top - r * 0.08], r * 0.78, r * 0.86, 0.6, trim, 0.7, { mat: 'metal', ink: 0.28 }, 0.6);
      // Krone aus Bernsteinzacken.
      for (const s of [-1, -0.5, 0, 0.5, 1]) figure.tube([[-0.2 - Math.abs(s), s * r * 0.7, top + r * 0.1], [-0.3 - Math.abs(s), s * r * 0.86, top + r * (0.9 - Math.abs(s) * 0.3)], [-0.7 - Math.abs(s), s * r * 0.98, top + r * (1.6 - Math.abs(s) * 0.5)]], [0.75, 0.85, 0.12], s === 0 ? '#ffb52e' : '#ffcf5e', 1, { part: `zacke${s}`, mat: 'shell', ink: 0.3 });
      break;
    default:
      drawHat(rig, r * 0.96, z + 0.3);
  }
}

export const KHITARI: Anatomy = { torso, head };
