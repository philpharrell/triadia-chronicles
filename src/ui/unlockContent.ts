/** Was welche Technologie freischaltet, in Worten für Baumenü, Schule und Forschung. */
import type { BuildingId, NationId, ProfessionId, RealmState, TechDef, TechEffects, TechId } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import { UNITS } from '../data/units';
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
  drill: (factor) => `Truppen sind ${formatPercent(factor - 1)} schneller ausgebildet`,
  restoreCost: (factor) => `Restaurieren kostet ${formatPercent(1 - factor)} weniger`,
};
/** Dieselben Wirkungen für die schmalen Karten der Forschung. */
const EFFECT_LABELS: Readonly<Record<keyof TechEffects, string>> = {
  berries: 'Mehr Beeren', decay: 'Weniger Verfall', restoreCost: 'Günstiger flicken', drill: 'Schneller ausbilden',
};
const EFFECT_IDS = Object.keys(EFFECTS) as (keyof TechEffects)[];

export interface Unlocks {
  /** Das Wichtigste daraus in ein, zwei Wörtern. */
  short: string;
  /** Alles, was sie bringt: Gebäude, Berufe, Truppen, Wirkungen. */
  gains: readonly string[];
}

export function describeUnlocks({ id, unlocks, effects }: TechDef, nation: NationId): Unlocks {
  const buildings = unlocks.buildings.map((type) => BUILDINGS[type].names[nation]);
  const known = EFFECT_IDS.filter((effect) => effects?.[effect] !== undefined);
  const gains = [
    ...buildings,
    ...unlocks.professions.map((job) => PROFESSIONS[job].name),
    ...UNITS.filter((unit) => unit.nation === nation && unit.requiresTech === id).map(({ name }) => name),
    ...known.map((effect) => EFFECTS[effect](effects?.[effect] ?? 1)),
  ];
  // Wer im Gebäude arbeitet, versteht sich auf der Karte von selbst.
  const [effect] = known;
  const short = buildings[0] ?? (effect ? EFFECT_LABELS[effect] : gains[0]);
  // Manche Technologie bringt dem eigenen Volk selbst nichts und öffnet nur den Weg zur nächsten.
  if (short === undefined) {
    const next = Object.values(TECHNOLOGIES).filter(({ requires }) => requires.includes(id)).map(({ name }) => name).join(' und ');
    return { short: 'Voraussetzung', gains: [`Voraussetzung für ${next}`] };
  }
  return { short, gains };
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
