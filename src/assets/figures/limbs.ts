import type { NationId } from '../../core/contracts';
import type { Rgb } from '../kit/color';
import { mix } from '../kit/color';
import type { Rig } from './rig';
import type { BodyPoint, Fabric } from './skeleton';
import { drawTool } from './tools';

const BRASS = '#d9a441';
const GLOVE = '#7d4c2d';

/** Punkt auf der Strecke von a nach b. */
export const on = (a: BodyPoint, b: BodyPoint, t: number): BodyPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

interface Leg { top: BodyPoint; knee: BodyPoint; foot: BodyPoint; side: number; name: string }

/** Beine mit Hose, Stiefeln oder Käfergliedern. Die Sohlen stehen auf dem Boden, `crouch` beugt die Knie. */
export function legs(rig: Rig, nation: NationId, crouch: number): void {
  const { build, pose, hip } = rig;
  const { leg, foot: sole, stride } = build;
  for (const side of [-1, 1]) {
    const lift = Math.max(0, pose.lift * side) * 1.7;
    const top: BodyPoint = [0, side * leg * 1.05, hip];
    const foot: BodyPoint = [pose.swing * side * stride, side * leg * 1.2, sole * 0.8 + lift];
    const bend = nation === 'azurier' ? 0.5 : 0.9;
    const knee: BodyPoint = [(top[0] + foot[0]) / 2 + bend + crouch * 0.8 + lift * 0.4, side * leg * 1.2, (top[2] + foot[2]) / 2 + 0.3];
    if (rig.costume.robe) hiddenLeg(rig, nation, foot, side);
    else LEGS[nation](rig, { top, knee, foot, side, name: side > 0 ? 'R' : 'L' });
  }
}

/** Unter dem Gewand schaut nur der Fuß hervor. */
function hiddenLeg({ figure, build: { foot: sole }, costume }: Rig, nation: NationId, [f, s, z]: BodyPoint, side: number): void {
  const shoe: Fabric = { part: `schuh${side}`, mat: nation === 'khitari' ? 'shell' : 'leather' };
  figure.limb([f - 0.3, s, z], [f + sole * 1.5, s + side * 0.2, z - sole * 0.1], sole * 0.9, sole * 0.78, costume.shoe, 0, shoe);
}

const LEGS: Record<NationId, (rig: Rig, leg: Leg) => void> = {
  azurier({ figure, build, costume }, { top, knee, foot, side, name }) {
    const { leg, foot: sole } = build;
    const pants: Fabric = { part: `hose${name}`, mat: 'cloth', soft: 0.7 };
    // Weite Hose, die sich über dem Stiefelschaft bauscht.
    figure.limb(top, knee, leg * 1.16, leg * 1.18, costume.thigh, 0, pants);
    figure.limb(knee, on(knee, foot, 0.42), leg * 1.18, leg * 1.12, costume.shin, 0, pants);
    boot(figure, foot, on(foot, knee, 0.62), leg * 0.98, sole, costume.shoe, name, side);
  },
  sylvaris({ figure, build, costume, outfit }, { top, knee, foot, side, name }) {
    const { leg, foot: sole } = build;
    const tights: Fabric = { part: `hose${name}`, mat: 'cloth', soft: 0.5 };
    figure.limb(top, on(top, knee, 0.55), leg * 1.32, leg * 1.2, costume.thigh, 0, tights);
    figure.limb(on(top, knee, 0.55), knee, leg * 1.2, leg * 0.92, costume.thigh, 0, tights);
    figure.limb(knee, on(knee, foot, 0.4), leg * 0.92, leg * 0.98, costume.shin, 0, tights);
    boot(figure, foot, on(foot, knee, 0.74), leg * 0.98, sole, costume.shoe, name, side);
    // Kniestulpe mit Spitze und zwei Riemen.
    const flap = on(foot, knee, 0.86);
    if (!outfit.mask) figure.limb([flap[0] + 0.7, flap[1], flap[2] - 0.6], [flap[0] + 1, flap[1], flap[2] + 1.5], 0.95, 0.35, mix(costume.shoe, '#e2b06a', 0.24), 0.5, { part: `stulpe${name}`, mat: 'leather' });
    for (const t of [0.34, 0.56]) {
      const at = on(foot, knee, t);
      figure.loop(at, leg * 1.12, leg * 1.12, 0.3, mix(costume.shoe, '#2b1a18', 0.45), 0.1, { mat: 'leather', ink: 0.12 });
    }
  },
  khitari({ figure, build, costume }, { top, knee, foot, side, name }) {
    const { leg } = build;
    const shell: Fabric = { part: `glied${name}`, mat: 'shell', soft: 0.3 };
    const joint = mix(costume.shin, '#4a2414', 0.5);
    // Glieder verdicken sich in der Mitte, dazwischen sitzen dunkle Gelenke.
    figure.limb(top, on(top, knee, 0.45), leg * 1.1, leg * 1.42, costume.thigh, 0, shell);
    figure.limb(on(top, knee, 0.45), on(top, knee, 0.94), leg * 1.42, leg * 0.72, costume.thigh, 0, shell);
    figure.ball(knee, leg * 0.92, joint, 0.15, { mat: 'shell', part: `knie${name}`, ink: 0.3 });
    const shin: Fabric = { part: `schiene${name}`, mat: 'shell', soft: 0.3 };
    figure.limb(on(knee, foot, 0.08), on(knee, foot, 0.4), leg * 0.74, leg * 1.12, costume.shin, 0, shin);
    figure.limb(on(knee, foot, 0.4), on(knee, foot, 0.92), leg * 1.12, leg * 0.56, costume.shin, 0, shin);
    figure.ball(on(knee, foot, 0.95), leg * 0.68, joint, 0.1, { mat: 'shell', part: `knoechel${name}`, ink: 0.3 });
    const claw: Fabric = { part: `fuss${name}`, mat: 'shell', soft: 0.3 };
    const heel: BodyPoint = [foot[0] - 0.2, foot[1], foot[2]];
    figure.ball(heel, 0.78, costume.shin, 0.2, claw);
    for (const spread of [-1, 0, 1]) figure.limb(heel, [heel[0] + 2.3 - Math.abs(spread) * 0.4, heel[1] + spread * 1.15 + side * 0.15, foot[2] - 0.35], 0.62, 0.36, costume.shoe, 0.2, claw);
    figure.limb(heel, [heel[0] - 1.2, heel[1], foot[2] - 0.3], 0.5, 0.3, costume.shoe, 0.1, claw);
  },
};

/** Stiefel mit umgeschlagenem Schaft, runder Kappe, Sohle und Schnürung. */
function boot(figure: Rig['figure'], foot: BodyPoint, cuff: BodyPoint, leg: number, sole: number, color: string, name: string, side: number): void {
  const [f, s, z] = foot;
  const base = z - sole * 0.8;
  const dark = mix(color, '#1f1418', 0.55);
  const lace = { color: mix(color, '#f3d9a8', 0.62), mat: 'plain', plain: true } as const;
  const leather: Fabric = {
    part: `stiefel${name}`, mat: 'leather', soft: 0.6,
    decal: (pf, ps, pz) => (pf > f + leg * 0.55 && pz > base + sole * 1.25 && Math.abs(ps - s) < 0.62 && (pz * 0.95) % 1 < 0.34 ? lace : null),
  };
  figure.limb(cuff, [f, s, base + sole * 1.05], leg * 1.12, leg * 1.02, color, 0.08, leather);
  figure.limb([f - 0.35, s, base + sole * 0.9], [f + sole * 1.05, s + side * 0.2, base + sole * 0.86], sole * 0.96, sole * 0.94, color, 0.12, leather);
  figure.limb([f - 0.6, s, base + 0.42], [f + sole * 1.35, s + side * 0.2, base + 0.42], sole * 0.82, sole * 0.8, dark, 0, { part: `sohle${name}`, flat: 0.55, ink: 0.3 });
  figure.loop(cuff, leg * 0.92, leg * 0.92, leg * 0.36, mix(color, '#e0a868', 0.3), 0.12, { mat: 'leather', ink: 0.3 });
}

/** Waffen, die es für jede Hand gibt. */
const PAIRED = new Set(['claws', 'axes']);
/** Wer damit arbeitet, trägt bei den Azurieren Handschuhe. */
const GLOVED = new Set(['hammer', 'pick', 'axe', 'hoe', 'crowbar', 'maul']);

/** Arme mit Ärmeln, Händen und Werkzeug. `standing` ist die Schulterhöhe ohne Kniebeuge, von ihr aus greifen die Hände nach unten. */
export function arms(rig: Rig, nation: NationId, standing: number): void {
  const { figure, ctx, outfit, build, pose, chest: [chestF, chestZ] } = rig;
  const working = pose.hand !== null;
  const handOf = (side: number): BodyPoint => {
    if (pose.other && side < 0) return [pose.other[0] + chestF, -build.chest - 0.4, chestZ - 1.6 + pose.other[1] * build.high];
    if (pose.hand && (side > 0 || pose.both)) {
      const [forward, high] = pose.hand;
      const z = high < 0 ? Math.max(1.6, standing - 1.6 + high * build.low) : chestZ - 1.6 + high * build.high;
      const main: BodyPoint = [forward + chestF, pose.both && outfit.tool !== 'bow' ? 1.3 : build.chest + 0.4, z];
      if (side > 0) return main;
      // Am Bogen zieht die zweite Hand die Sehne zur Wange.
      if (outfit.tool === 'bow') return [main[0] - 2 - pose.tilt * 5.6, -0.6, main[2] + 0.6];
      // Die zweite Hand greift weiter unten an den Stiel, ohne Werkzeug daneben auf den Boden.
      return outfit.tool === 'none' || outfit.tool === 'spyglass'
        ? [main[0], -1.9, main[2]]
        : [main[0] - Math.sin(pose.tilt) * 3.4, -0.2, main[2] - Math.cos(pose.tilt) * 3.4];
    }
    const reach = -pose.swing * side * (build.arm * 0.45);
    return [reach + 1 + chestF, side * (build.chest + 1.2 + build.armWidth * 0.5), chestZ - build.arm + Math.abs(reach) * 0.3];
  };
  for (const side of [-1, 1]) {
    const hand = handOf(side);
    const shoulder: BodyPoint = [chestF, side * build.chest * 0.9, chestZ - 1.2];
    const elbow: BodyPoint = [
      (hand[0] + chestF) / 2 - 0.5, (side * (build.chest + 1.3) + hand[1]) / 2 + side * 0.5, (hand[2] + chestZ - 1.2) / 2 - (working ? 0.5 : 0),
    ];
    ARMS[nation](rig, { shoulder, elbow, hand, side, name: side > 0 ? 'R' : 'L', grip: working ? side > 0 || pose.both || pose.other !== undefined : side > 0 && outfit.tool !== 'none' });
    if (side > 0) drawTool(figure, ctx, outfit, hand, pose.tilt, working);
    else if (PAIRED.has(outfit.tool)) drawTool(figure, ctx, outfit, hand, pose.other?.[2] ?? pose.tilt, working, side);
  }
}

interface Arm { shoulder: BodyPoint; elbow: BodyPoint; hand: BodyPoint; side: number; name: string; grip: boolean }

const ARMS: Record<NationId, (rig: Rig, arm: Arm) => void> = {
  azurier(rig, arm) {
    const { figure, build: { armWidth: w }, costume, outfit } = rig;
    const { shoulder, elbow, hand, name } = arm;
    if (costume.robe) { wideSleeve(rig, arm); return; }
    // Bauschiger Hemdsärmel, am Ellbogen aufgekrempelt.
    const sleeve: Fabric = { part: `aermel${name}`, mat: 'cloth', soft: 0.7 };
    figure.limb(shoulder, on(shoulder, elbow, 0.7), w * 1.22, w * 1.3, costume.upperArm, 0.1, sleeve);
    figure.limb(on(shoulder, elbow, 0.7), elbow, w * 1.3, w * 1.06, costume.upperArm, 0.1, sleeve);
    const gloved = GLOVED.has(outfit.tool) && !outfit.armor;
    figure.limb(on(elbow, hand, 0.16), hand, w * 0.96, w * 0.8, costume.forearm, 0, { part: `unterarm${name}`, mat: outfit.armor ? 'metal' : 'skin' });
    figure.loop(on(elbow, hand, 0.14), w * 0.62, w * 0.62, w * 0.5, mix(costume.upperArm, '#ffffff', 0.12), 0.2, { mat: 'cloth', ink: 0.3 });
    if (gloved) figure.limb(on(elbow, hand, 0.55), on(elbow, hand, 0.78), w * 1.16, w * 0.98, GLOVE, 0.15, { part: `stulpe${name}`, mat: 'leather' });
    fingers(rig, arm, gloved ? GLOVE : costume.skin, gloved ? 'leather' : 'skin');
  },
  sylvaris(rig, arm) {
    const { figure, build: { armWidth: w }, costume, outfit } = rig;
    const { shoulder, elbow, hand, name } = arm;
    if (costume.robe) { wideSleeve(rig, arm); return; }
    const skin: Fabric = { part: `arm${name}`, mat: outfit.mask ? 'cloth' : 'skin', soft: 0.5 };
    figure.limb(shoulder, on(shoulder, elbow, 0.5), w * 1.16, w * 1.18, costume.upperArm, 0, skin);
    figure.limb(on(shoulder, elbow, 0.5), elbow, w * 1.18, w * 0.94, costume.upperArm, 0, skin);
    figure.limb(elbow, hand, w * 0.94, w * 0.74, outfit.mask ? costume.upperArm : costume.skin, 0, skin);
    if (!outfit.mask) figure.loop(on(shoulder, elbow, 0.62), w * 1.02, w * 1.02, 0.34, BRASS, 0.1, { mat: 'metal', ink: 0.2 });
    // Geschnürte Armschiene mit hellen Rändern.
    const brace: Fabric = { part: `schiene${name}`, mat: outfit.armor ? 'metal' : 'leather', soft: 0.4 };
    figure.limb(on(elbow, hand, 0.2), on(elbow, hand, 0.78), w * 1.16, w * 0.96, costume.forearm, 0.12, brace);
    for (const t of [0.2, 0.78]) figure.loop(on(elbow, hand, t), w * (1.12 - t * 0.24), w * (1.12 - t * 0.24), 0.26, mix(costume.forearm, '#f0c070', 0.45), 0.2, { mat: 'leather', ink: 0.12 });
    fingers(rig, arm, costume.skin, 'skin');
  },
  khitari(rig, arm) {
    const { figure, build: { armWidth: w }, costume, outfit } = rig;
    const { shoulder, elbow, hand, name } = arm;
    if (costume.robe) { wideSleeve(rig, arm); return; }
    const joint = mix(costume.forearm, '#4a2414', 0.5);
    const upper: Fabric = { part: `oberarm${name}`, mat: 'shell', soft: 0.3 };
    figure.ball(shoulder, w * 1.3, mix(costume.body, '#2c1a16', 0.12), 0.3, { part: `schulter${name}`, mat: 'leather', ink: 0.35 });
    figure.limb(on(shoulder, elbow, 0.12), on(shoulder, elbow, 0.5), w * 0.82, w * 1.16, costume.upperArm, 0, upper);
    figure.limb(on(shoulder, elbow, 0.5), on(shoulder, elbow, 0.92), w * 1.16, w * 0.7, costume.upperArm, 0, upper);
    figure.ball(elbow, w * 0.88, joint, 0.1, { part: `ellbogen${name}`, mat: 'shell', ink: 0.3 });
    const lower: Fabric = { part: `unterarm${name}`, mat: outfit.armor ? 'metal' : 'shell', soft: 0.3 };
    figure.limb(on(elbow, hand, 0.1), on(elbow, hand, 0.45), w * 0.74, w * 1.12, costume.forearm, 0, lower);
    figure.limb(on(elbow, hand, 0.45), on(elbow, hand, 0.88), w * 1.12, w * 0.6, costume.forearm, 0, lower);
    fingers(rig, arm, mix(costume.skin, '#6b3216', 0.3), 'shell');
  },
};

/** Weiter Gewandärmel, der sich zur Hand öffnet und einen hellen Saum trägt. */
function wideSleeve(rig: Rig, arm: Arm): void {
  const { figure, build: { armWidth: w }, costume, outfit } = rig;
  const { shoulder, elbow, hand, name } = arm;
  const sleeve: Fabric = { part: `aermel${name}`, mat: 'cloth', soft: 0.6 };
  const wide = w * 0.4 + 1.1;
  figure.limb(shoulder, elbow, w * 1.12, wide * 1.04, costume.upperArm, 0.1, sleeve);
  figure.limb(elbow, on(elbow, hand, 0.66), wide * 1.04, wide * 1.2, costume.upperArm, 0.1, sleeve);
  // Der Ärmel hängt unter dem Unterarm durch.
  const low = on(elbow, hand, 0.6);
  figure.limb(elbow, [low[0], low[1], low[2] - 1.5], wide * 0.8, wide * 0.7, costume.upperArm, 0.1, sleeve);
  const hem = on(elbow, hand, 0.72);
  figure.limb([hem[0], hem[1], hem[2] - 1.3], hem, wide * 0.92, wide * 1.12, outfit.trim, 0.5, { part: `saum${name}`, mat: 'cloth', flat: 0.62, ink: 0.3 });
  fingers(rig, arm, costume.skin, 'skin');
}

/** Hand mit Daumen und drei Fingern: locker hängend oder um einen Griff geschlossen. */
function fingers({ figure, build: { hand: size } }: Rig, { elbow, hand, side, name, grip }: Arm, color: string | Rgb, mat: Fabric['mat']): void {
  const r = size * 0.72;
  const reach = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]) || 1;
  const [f, s, z] = [0, 1, 2].map((i) => ((hand[i] ?? 0) - (elbow[i] ?? 0)) / reach) as [number, number, number];
  const palm: Fabric = { part: `hand${name}`, soft: 0.3, ink: 0.36, ...(mat ? { mat } : {}) };
  const at = (along: number, aside: number, lift = 0): BodyPoint => [hand[0] + f * along - z * aside * 0.55, hand[1] + s * along + aside * 0.84, hand[2] + z * along + lift];
  figure.limb(at(-r * 0.7, 0), hand, r * 0.86, r * 1.04, color, 0.4, palm);
  for (const spread of [-0.78, 0, 0.78]) {
    if (grip) figure.limb(at(r * 0.3, spread * r, r * 0.3), at(r * 0.86, spread * r, -r * 0.5), r * 0.46, r * 0.42, color, 0.7, palm);
    else figure.limb(at(r * 0.5, spread * r), at(r * 1.62 - Math.abs(spread) * r * 0.3, spread * r * 1.1), r * 0.42, r * 0.32, color, 0.45, palm);
  }
  figure.limb(at(-r * 0.1, -side * r * 0.7), [at(r * 0.8, -side * r * 1.05)[0] + r * 0.5, at(r * 0.8, -side * r * 1.05)[1], at(r * 0.8, 0)[2]], r * 0.44, r * 0.34, color, 0.6, palm);
}
