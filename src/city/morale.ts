import { NATION_IDS, type MoraleCause, type SettlementState } from '../core/contracts';
import { CRIME_POPULATION } from '../data/rules';
import { BUILDINGS } from '../data/buildings';
import { WISH_GRACE_SECONDS } from './wishes';

/** Grundwert und satte Bürger ergeben zusammen den Start: normale Steuern, normales Tempo. */
const BASE = 45;
const FOOD = { none: 5, scarce: -8, famine: -25 } as const;
export const START_MOTIVATION = BASE + FOOD.none;
const CROWDED = -6;
const LUXURY = 10;
/** Fremde Genussmittel sind etwas Besonderes: das erste Volk zählt viel, jedes weitere etwas dazu. */
const DELICACY = 18;
const MORE_DELICACIES = 6;
/** Je Wunsch nach der Schonfrist. Mehr als drei wiegen nicht schwerer, sonst wäre eine große Stadt schnell verloren. */
const WISH = -5;
const MAX_WISHES = 3;
/** Abzug bei Kriminalität 100 und bei völlig verfallenen Gebäuden. */
const CRIME = -20;
const DECAY = -12;
/** Punkte je Sekunde, mit denen sich die Motivation der Summe nähert. */
const DRIFT = 0.1;

/** Beginnt spürbar, damit eine Stadt an der Schwelle schon erste Diebe sieht. */
const CRIME_BASE = 12;
const CRIME_PER_RESIDENT = 1.5;
const MAX_CRIME_BY_SIZE = 45;
/** Zusätzliche Kriminalität je Punkt Motivation unter der Mitte. */
const CRIME_BY_MOOD = 0.7;
/** Auf diesen Anteil senkt jede Wache mit Polizist die Kriminalität. Ganz verschwindet sie nicht, sonst gäbe es nichts zu fangen. */
const POLICE = 0.5;
const CRIME_RISE = 2.5 / 60;
const CRIME_FALL = 10 / 60;

const FAMINE_TEMPO = 0.5;

const clamp = (value: number): number => Math.max(0, Math.min(100, value));
const approach = (value: number, target: number, up: number, down: number): number => (
  value < target ? Math.min(target, value + up) : Math.max(target, value - down)
);

/** Mittlerer Schaden aller fertigen Gebäude, 0..1. */
function damageShare({ buildings }: SettlementState): number {
  const standing = buildings.filter((b) => b.construction >= 1);
  if (standing.length === 0) return 0;
  return standing.reduce((sum, { hp, maxHp }) => sum + 1 - hp / maxHp, 0) / standing.length;
}

/** Größte Wirkung zuerst, ohne Nullen. Jede Art von Vergnügen zählt nur einmal. */
export function causesOf(city: SettlementState, residents: number, now: number): { cause: MoraleCause; points: number }[] {
  const { morale, nation, population, storage, buildings } = city;
  const causes = new Map<MoraleCause, number>([['base', BASE], ['food', FOOD[population.hunger]]]);
  if (residents > population.limit) causes.set('housing', CROWDED);
  for (const { type, status } of buildings) {
    if (status === 'active' && BUILDINGS[type].comfort > 0) causes.set(type, BUILDINGS[type].comfort);
  }
  if (storage.stock.luxury >= 1) causes.set('luxury', LUXURY);
  const treats = NATION_IDS.filter((id) => id !== nation && storage.delicacies[id] > 0).length;
  if (treats > 0) causes.set('delicacy', DELICACY + (treats - 1) * MORE_DELICACIES);
  const pressing = morale.wishes.filter(({ since }) => now - since >= WISH_GRACE_SECONDS).length;
  causes.set('wishes', WISH * Math.min(MAX_WISHES, pressing));
  causes.set('crime', Math.round((CRIME * morale.crime) / 100));
  causes.set('decay', Math.round(DECAY * damageShare(city)));
  return [...causes]
    .map(([cause, points]) => ({ cause, points }))
    .filter(({ points }) => points !== 0)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
}

/** Diesem Wert nähert sich die Kriminalität. Er bleibt begrenzt, damit sich keine Stadt festfährt. */
export function crimeTarget({ morale, buildings }: SettlementState, residents: number): number {
  if (residents < CRIME_POPULATION) return 0;
  const bySize = Math.min(MAX_CRIME_BY_SIZE, CRIME_BASE + (residents - CRIME_POPULATION) * CRIME_PER_RESIDENT);
  const byMood = Math.max(0, START_MOTIVATION - morale.motivation) * CRIME_BY_MOOD;
  const police = buildings.filter((b) => b.type === 'police' && b.status === 'active').length;
  return clamp((bySize + byMood) * POLICE ** police);
}

/** 0,75 bei Motivation 0, normal bei 50, 1,25 bei 100. Hungersnot halbiert. */
export const tempoOf = ({ morale: { motivation }, population: { hunger } }: SettlementState): number => (
  (0.75 + motivation / 200) * (hunger === 'famine' ? FAMINE_TEMPO : 1)
);

/** Ursachen und Tempo gelten sofort, auch bei angehaltenem Spiel. */
export function updateCauses(city: SettlementState, residents: number, now: number): void {
  city.morale.causes = causesOf(city, residents, now);
  city.morale.tempo = tempoOf(city);
}

export function driftMorale(city: SettlementState, residents: number, dt: number): void {
  const { morale } = city;
  const goal = clamp(morale.causes.reduce((sum, { points }) => sum + points, 0));
  morale.motivation = approach(morale.motivation, goal, DRIFT * dt, DRIFT * dt);
  morale.crime = approach(morale.crime, crimeTarget(city, residents), CRIME_RISE * dt, CRIME_FALL * dt);
}
