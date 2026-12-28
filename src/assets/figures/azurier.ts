import { css, mix } from '../kit/color';
import { dab } from '../kit/surface';
import { goggles, mask, round } from './faces';
import { drawHat } from './heads';
import type { Anatomy, Rig } from './rig';

const LEATHER = '#8a5a38';
const APRONLESS = new Set(['hood', 'mitre']);

/** Klein und stämmig: rundes Bäuchlein, Lederschürze und Werkzeuggürtel. */
function torso({ figure, outfit, costume, build, hip, chest: [chestF, chestZ] }: Rig): void {
  const { belly, chest } = build;
  const { robe, body } = costume;
  if (robe) figure.limb([0, 0, 3.4], [0.2, 0, hip + 2.4], belly * 1.02, belly, body, -0.1);
  figure.limb([0.2, 0, hip + 2.2], [chestF, 0, chestZ - chest * 0.5], belly, chest, body);
  if (!robe) figure.limb([0, 0, hip + 0.4], [0.1, 0, hip + 1.2], belly * 0.86, belly * 0.94, costume.thigh, -0.2);
  if (robe || outfit.mask || outfit.armor || outfit.gear === 'apron' || APRONLESS.has(outfit.hat)) {
    figure.limb([belly * 0.62, -belly * 0.62, hip + 1.6], [belly * 0.62, belly * 0.62, hip + 1.6], 1, 1, robe ? outfit.trim : LEATHER, 1.2);
    return;
  }
  // Latzschürze, Riemen und Gürteltaschen.
  figure.limb([belly * 0.42, 0, hip + 0.9], [belly * 0.44 + chestF, 0, hip + 3.9], belly * 0.76, belly * 0.56, LEATHER, 0.8);
  for (const side of [-1, 1]) figure.limb([chest * 0.8 + chestF, side * 2, chestZ - 2.4], [chestF, side * 2.7, chestZ + 1.4], 0.6, 0.6, '#5d3a28', 1.1);
  figure.limb([belly * 0.6, -belly * 0.6, hip + 1.2], [belly * 0.6, belly * 0.6, hip + 1.2], 0.95, 0.95, '#54331f', 1.6);
  // Aus der Tasche schaut ein Schraubenschlüssel.
  figure.limb([1, belly * 1.06, hip + 1], [0.4, belly * 1.14, hip + 4.2], 0.6, 0.6, '#aeb8c8', 1);
  figure.ball([0.3, belly * 1.16, hip + 4.8], 1.15, '#cdd6e2', 1.1);
  figure.limb([1, belly * 1.02, hip - 0.4], [1, belly * 1.02, hip + 0.8], 1.6, 1.4, '#a56c3e', 1);
}

const GOGGLED = new Set(['pick', 'book', 'hammer']);

/** Großer runder Kopf mit spitzen Ohren und Knollennase. */
function head(rig: Rig): void {
  const { figure: body, ctx, build: { head: r }, outfit, costume: { skin, hair }, look, head: [f, z] } = rig;
  const figure = body.shifted(f);
  figure.ball([0, 0, z], r, skin);
  for (const side of [-1, 1]) {
    figure.limb([-0.2, side * r * 0.86, z - 0.4], [-2, side * r * 1.6, z + 3.4], 1.75, 0.4, skin, 0.3);
    figure.mark([0.2, side * r * 1.12, z + 0.5], (x, y) => {
      if (figure.toward(1, side * 0.9) > 0) dab(ctx, x, y, 0.75, 1.2, side * 0.7, 'rgba(38,70,120,0.4)');
    }, 0.6);
  }
  // Haarkranz im Nacken, je nach Aussehen mit Vollbart oder Dutt.
  if (outfit.hat !== 'hood') {
    for (const s of [-0.62, -0.2, 0.2, 0.62]) figure.limb([-r * 0.62, s * r, z + 0.6], [-r * 0.74, s * r * 1.02, z - r * 0.62], 1.7, 0.9, hair, -0.2);
    if (look === 2) figure.ball([-r * 1.12, 0, z + 0.4], 2.3, hair, -0.4);
  }
  if (look === 1) {
    figure.limb([r * 0.62, 0, z - r * 0.62], [r * 0.7, 0, z - r * 1.12], r * 0.56, r * 0.3, hair, 1.9);
    for (const side of [-1, 1]) figure.limb([r * 0.9, side * 0.4, z - r * 0.36], [r * 0.72, side * 2.6, z - r * 0.5], 1, 0.6, hair, 2.7);
  }
  if (outfit.mask) mask(rig);
  round(rig, [r * 0.86, r * 0.4, z + r * 0.12], [1.3, 1.55], '#2a1c34');
  if (figure.toward(1, 0) > -0.1) {
    figure.ball([r * 1.04, 0, z - r * 0.16], 1.75, mix(skin, '#ff9fae', 0.26), 2.9);
    if (look !== 1) figure.mark([r * 0.9, 0, z - r * 0.58], (x, y) => {
      ctx.strokeStyle = css(mix(skin, '#1b1c48', 0.62));
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(x, y - 1.1, 1.7, 0.4, Math.PI - 0.4);
      ctx.stroke();
    }, 2.6);
  }
  drawHat(body, ctx, r, [f, z], outfit);
  if (GOGGLED.has(outfit.tool)) goggles(rig, z + r * 0.6, 1.75);
}

export const AZURIER: Anatomy = { torso, head };
