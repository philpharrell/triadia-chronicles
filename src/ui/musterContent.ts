/** Ausbildung von Truppen und Besatzung der Außenposten in einfachen Worten. */
import type { BuildingId, BuildingState, SimState, TechId, UnitRole } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { TECHNOLOGIES } from '../data/technologies';
import { unitDef, unitsOf } from '../data/units';
import { garrisonOf, isUnpaid, outpostSlots } from '../military/stats';
import type { CityView } from './cityView';
import { amountOf } from './economyContent';
import { formatPercent, formatSpan } from './format';
import { asObject } from './labels';
import { describeTraits, ROLE_TEXT, summarizeUnits } from './unitContent';
import { missingTechFor } from './unlockContent';

const MUSTERS: readonly BuildingId[] = ['barracks', 'beastFarm', 'mageTower'];
export const isMuster = (type: BuildingId): boolean => MUSTERS.includes(type);
export const isOutpost = (type: BuildingId): boolean => type === 'smallOutpost' || type === 'largeOutpost';

/** Art der Einheit in einem Wort für die Karte. */
const ROLE_NAMES: Readonly<Record<UnitRole, string>> = {
  ranged: 'Fernkampf', melee: 'Nahkampf', saboteur: 'gegen Gebäude', siege: 'gegen Gebäude', healer: 'heilt', mage: 'Magie', flyer: 'fliegt',
};

export interface RecruitOffer {
  id: string;
  name: string;
  role: string;
  gold: number;
  weapons: number;
  /** Davon fehlt etwas. */
  short: { gold: boolean; weapons: boolean };
  /** Diese Technologie fehlt noch, der Klick führt dorthin. */
  locked: TechId | null;
  /** „erst nach der Forschung …“, sonst leer. */
  lockText: string;
  facts: readonly string[];
}

const plural = (amount: number, one: string, many: string): string => `${amount} ${amount === 1 ? one : many}`;

/** Alles, was das eigene Volk in diesem Gebäude ausbilden kann. */
export function describeRecruits(view: CityView, type: BuildingId): RecruitOffer[] {
  const { realm } = view;
  const weapons = amountOf(view, 'weapons');
  return unitsOf(realm.nation, type).map((unit) => {
    const { id, name, role, cost, trainingSeconds, upkeep, requiresTech } = unit;
    const locked = knows(realm, requiresTech) ? null : requiresTech;
    const price = cost.weapons > 0 ? `${cost.gold} Gold und ${plural(cost.weapons, 'Waffe', 'Waffen')}` : `${cost.gold} Gold`;
    const facts = [
      ROLE_TEXT[role],
      describeTraits(unit).map(({ label, value }) => `${label}: ${value}`).join(', '),
      `Kostet ${price} und dauert ${formatSpan(trainingSeconds)}. Danach ${upkeep} Gold Sold je Spielminute.`,
    ];
    const short = { gold: realm.finance.gold < cost.gold, weapons: weapons < cost.weapons };
    if (locked) facts.push(`Dafür musst du erst ${TECHNOLOGIES[locked].name} erforschen.`);
    else {
      if (short.gold) facts.push(`Dir fehlen ${Math.ceil(cost.gold - realm.finance.gold)} Gold.`);
      if (short.weapons) facts.push(`Es ${cost.weapons - weapons === 1 ? 'fehlt' : 'fehlen'} ${plural(cost.weapons - weapons, 'Waffe', 'Waffen')}.`);
    }
    return {
      id, name, role: ROLE_NAMES[role], gold: cost.gold, weapons: cost.weapons, short, locked, facts,
      lockText: locked ? `erst nach der Forschung ${TECHNOLOGIES[locked].name}` : '',
    };
  });
}

export interface MusterEntry {
  id: number;
  name: string;
  state: string;
  /** Wird gerade ausgebildet, `state` ist dann der Fortschritt. */
  isTraining: boolean;
  /** 0..1 */
  progress: number;
}

export function describeMuster({ muster, status }: BuildingState): MusterEntry[] {
  // Nur der vorderste Angekommene macht Fortschritt.
  const current = status === 'active' ? muster.find(({ arrived }) => arrived)?.id : undefined;
  return muster.map(({ id, unitId, recruitId, arrived, progress }) => ({
    id, name: unitDef(unitId).name, progress, isTraining: id === current,
    state: id === current ? formatPercent(progress) : arrived ? 'wartet, bis die Ausbildung weitergeht'
      : recruitId !== null ? 'ein Träger ist auf dem Weg hierher' : 'wartet auf einen freien Träger',
  }));
}

/** Was der Ausbildung gerade im Weg steht, sonst wie sie abläuft. */
export function musterNote({ realm, city }: CityView, { type, status, paused }: BuildingState): { text: string; isWarning: boolean } {
  const { operator } = BUILDINGS[type];
  if (paused) return { text: 'Das Gebäude ist pausiert. Solange ruht die Ausbildung.', isWarning: true };
  if (status !== 'active' && operator) return { text: `Erst muss hier jemand arbeiten: Weise einen ${asObject(operator)} zu.`, isWarning: true };
  if (isUnpaid(realm.finance)) return { text: 'Dein Gold reicht nicht für den Sold. Solange kämpfen deine Truppen schwächer.', isWarning: true };
  const noSmith = missingTechFor(realm, 'weaponsmith') !== null || !city.buildings.some(({ type: other }) => other === 'weaponsmith');
  const needsWeapons = unitsOf(realm.nation, type).some(({ cost }) => cost.weapons > 0);
  if (needsWeapons && noSmith && city.storage.stock.weapons < 1) {
    return { text: 'Dir fehlen Waffen. Eine Mine macht Eisen, eine Waffenschmiede daraus Waffen. Du kannst sie auch auf dem Marktplatz einkaufen.', isWarning: true };
  }
  return { text: 'Aus einem freien Träger wird eine Einheit. Sie isst nichts, bekommt aber Sold.', isWarning: false };
}

export interface GarrisonModel {
  /** „1 von 2 Plätzen besetzt“ */
  title: string;
  units: readonly { id: number; name: string; detail: string }[];
  hint: string;
}

export function describeGarrison(state: SimState, building: BuildingState): GarrisonModel {
  const inside = garrisonOf(state, building.id);
  const slots = outpostSlots(building);
  const free = slots - inside.length;
  return {
    title: `${inside.length} von ${slots} Plätzen besetzt`,
    units: inside.map((unit) => ({
      id: unit.id, name: unitDef(unit.unitId).name, detail: `Leben ${formatPercent(summarizeUnits([unit]).health)}`,
    })),
    hint: free > 0
      ? 'So besetzt du ihn: Wähle Fernkämpfer aus und klicke mit rechts auf dieses Gebäude. Drinnen kann ihnen niemand schaden.'
      : 'Alle Plätze sind besetzt. Drinnen kann der Besatzung niemand schaden, solange das Gebäude steht.',
  };
}
