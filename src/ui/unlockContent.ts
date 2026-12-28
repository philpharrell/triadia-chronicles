/** Was welche Technologie freischaltet, in Worten für Baumenü, Schule und Forschung. */
import type { BuildingId, NationId, ProfessionId, RealmState, TechDef, TechEffects, TechId } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import { UNIT_REQUIRED_TECH } from '../data/units';
import { formatPercent } from './format';
import { aBuilding } from './labels';

const PROFESSION_TECH = new Map<ProfessionId, TechId>(
  Object.values(TECHNOLOGIES).flatMap(({ id, unlocks }) => unlocks.professions.map((profession) => [profession, id] as const)),
);

export const techOfProfession = (profession: ProfessionId): TechId | null => PROFESSION_TECH.get(profession) ?? null;

/** Technologie, die für das Gebäude noch fehlt, sonst null. */
export function missingTechFor(realm: RealmState, type: BuildingId): TechId | null {
  const { requiresTech } = BUILDINGS[type];
  return knows(realm, requiresTech) ? null : requiresTech;
}

/** Technologie, die für den Beruf noch fehlt, sonst null. */
export function missingTechForJob(realm: RealmState, profession: ProfessionId): TechId | null {
  const tech = techOfProfession(profession);
  return knows(realm, tech) ? null : tech;
}

const EFFECTS: Readonly<Record<keyof TechEffects, (factor: number) => string>> = {
  berries: (factor) => `Beeren wachsen ${formatPercent(factor - 1)} schneller nach`,
  decay: (factor) => `Gebäude verfallen ${formatPercent(1 - factor)} langsamer`,
  restoreCost: (factor) => `Restaurieren kostet ${formatPercent(1 - factor)} weniger`,
};
/** Dieselben Wirkungen für die schmalen Karten der Forschung. */
const EFFECT_LABELS: Readonly<Record<keyof TechEffects, string>> = {
  berries: 'Mehr Beeren', decay: 'Weniger Verfall', restoreCost: 'Günstiger flicken',
};
const EFFECT_IDS = Object.keys(EFFECTS) as (keyof TechEffects)[];

export interface Unlocks {
  /** Das Wichtigste daraus in ein, zwei Wörtern, leer, wenn sie jetzt noch nichts bringt. */
  short: string;
  /** Was sie jetzt schon bringt. */
  now: readonly string[];
  /** Was erst eine spätere Version des Spiels enthält. */
  later: readonly string[];
}

/** Truppen gibt es noch nicht, darum zählen sie immer zu dem, was später kommt. */
export function describeUnlocks({ id, unlocks, effects }: TechDef, nation: NationId): Unlocks {
  const now: string[] = [];
  const later: string[] = [];
  for (const type of unlocks.buildings) (BUILDINGS[type].phase <= CURRENT_PHASE ? now : later).push(BUILDINGS[type].names[nation]);
  for (const job of unlocks.professions) (PROFESSIONS[job].phase <= CURRENT_PHASE ? now : later).push(PROFESSIONS[job].name);
  for (const effect of EFFECT_IDS) {
    const factor = effects?.[effect];
    if (factor !== undefined) now.push(EFFECTS[effect](factor));
  }
  // Wer im Gebäude arbeitet, versteht sich auf der Karte von selbst.
  const [building] = unlocks.buildings.filter((type) => BUILDINGS[type].phase <= CURRENT_PHASE);
  const [effect] = EFFECT_IDS.filter((key) => effects?.[key] !== undefined);
  const short = building ? BUILDINGS[building].names[nation] : effect ? EFFECT_LABELS[effect] : now[0] ?? '';
  if (unlocks.unitRoles.length > 0 || Object.values(UNIT_REQUIRED_TECH).includes(id)) later.push('Neue Truppen');
  return { short, now, later };
}

/** Rat zu einem Gebäude, das helfen würde: bauen oder erst erforschen. `more`, wenn schon eins steht. */
export function buildAdvice(realm: RealmState, type: BuildingId, more = false): string {
  const tech = missingTechFor(realm, type);
  if (tech) return `Erforsche ${TECHNOLOGIES[tech].name}, dann kannst du ${aBuilding(type, realm.nation)} bauen.`;
  return `Baue ${more ? 'noch ' : ''}${aBuilding(type, realm.nation)}.`;
}

/** Wie buildAdvice, nennt aber fehlendes Gold. Nur für Anzeigen, die sich laufend erneuern. */
export function buildOrSave(realm: RealmState, type: BuildingId, more = false): string {
  const missing = BUILDINGS[type].cost.gold - Math.floor(realm.finance.gold);
  if (missing <= 0 || missingTechFor(realm, type)) return buildAdvice(realm, type, more);
  return `Spare noch ${missing} Gold, dann kannst du ${more ? 'noch ' : ''}${aBuilding(type, realm.nation)} bauen.`;
}

/** Kurzer Rat bei Hunger für Meldungen. Die Übersicht kennt die Stadt und rät genauer, siehe planFood. */
export function foodAdvice(realm: RealmState): string {
  const hunting = missingTechForJob(realm, 'hunter');
  if (hunting) return `Erforsche ${TECHNOLOGIES[hunting].name}, dann kannst du in der Schule Jäger ausbilden.`;
  if (missingTechFor(realm, 'plantation')) return `Bilde in der Schule einen Jäger aus. ${buildAdvice(realm, 'plantation')}`;
  return `Bilde in der Schule einen Jäger aus oder baue ${aBuilding('plantation', realm.nation)}.`;
}
