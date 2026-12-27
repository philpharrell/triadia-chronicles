import type { BuildGood, BuildingId, NationId, Refusal, SimEvent } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { STORED_GOODS } from './economyContent';
import { foodAdvice } from './labels';

/** Ein ganzer Satz je Ablehnung. Fehlt einer, meldet das der Compiler. */
export const REFUSALS: Readonly<Record<Refusal, string>> = {
  outsideTerritory: 'Das liegt außerhalb deines Hoheitsgebiets.',
  unexplored: 'Dieses Gebiet ist noch unerforscht.',
  water: 'Auf Wasser kannst du nicht bauen.',
  building: 'Hier steht schon ein Gebäude.',
  tooClose: 'Zu dicht am Nachbarn: Eine Kachel muss frei bleiben.',
  nodes: 'Bäume, Felsen oder Sträucher stehen im Weg.',
  rubble: 'Hier liegt noch Bauschutt.',
  unreachable: 'Die Tür wäre vom Rathaus aus nicht zu erreichen.',
  cityLimit: 'Mehr davon darf es in dieser Stadt nicht geben.',
  gold: 'Dafür reicht dein Gold nicht.',
  notFound: 'Das gibt es nicht mehr.',
  notAllowed: 'Das ist hier nicht möglich.',
  lastSchool: 'Deine letzte Schule muss bleiben. Baue zuerst eine neue.',
  noSchool: 'Dafür brauchst du eine fertige Schule, die in Betrieb ist.',
  noCandidate: 'Dafür ist gerade niemand verfügbar.',
  sameProfession: 'Das ist schon der jetzige Beruf.',
  alreadyTraining: 'Diese Ausbildung läuft schon.',
  alreadyOperator: 'Dieser Bürger führt das Gebäude schon.',
  nothingToConvert: 'Es liegt nichts zum Umwandeln im Lager.',
  storageFull: 'Im Lager ist dafür kein Platz mehr.',
};

export type Tone = 'info' | 'warn';

export interface Message {
  text: string;
  /** Zusatz in kleiner Schrift, leer wenn nicht nötig. */
  detail: string;
  tone: Tone;
  /** Ein Klick öffnet das Menü dieses Gebäudes am Ort der Meldung. */
  opens?: BuildingId;
  /** Betrifft das Ereignis eins von mehreren Dingen, sammelt eine einzige Meldung alle und beschreibt sie zusammen. */
  part?: MessagePart;
}

export interface MessagePart { id: string; describe(ids: readonly string[]): string }

/** „Holz“, „Holz und Stein“, „Holz, Stein und Nahrung“. */
function listOf(names: readonly string[]): string {
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

/** Volle Waren in der Reihenfolge der Ressourcenleiste. */
function describeFull(ids: readonly string[], nation: NationId): string {
  const names = STORED_GOODS.filter((good) => ids.includes(good)).map((good) => NATIONS[nation].goods[good]);
  return `${listOf(names)}: Ein Lagerhaus schafft Platz.`;
}

const MATERIAL: Readonly<Record<BuildGood, string>> = { wood: 'Holz', stone: 'Stein' };

/** Meldungstext je Ereignis. Vorgegebene Meldungen stehen wörtlich wie in 01_GAME_DESIGN_1TO1.md. */
export function describeEvent(event: SimEvent, nation: NationId): Message {
  switch (event.kind) {
    case 'buildingFinished':
      return { text: `${BUILDINGS[event.building].names[nation]} ist fertig`, detail: '', tone: 'info' };
    case 'buildingDemolished':
      return { text: `${BUILDINGS[event.building].names[nation]} abgerissen`, detail: '', tone: 'info' };
    case 'operatorMissing': {
      const { names, operator } = BUILDINGS[event.building];
      const wanted = operator ? `: Hier klicken und einen ${PROFESSIONS[operator].name} zuweisen.` : '';
      return { text: 'Dem Gebäude fehlt ein Betreiber', detail: `${names[nation]}${wanted}`, tone: 'warn', opens: event.building };
    }
    case 'operationStarted':
      return { text: 'Ein Gebäude hat seinen Betrieb aufgenommen', detail: BUILDINGS[event.building].names[nation], tone: 'info' };
    case 'materialsMissing':
      return { text: `Einer Baustelle fehlt ${MATERIAL[event.good]}`, detail: 'Im Lager ist nichts mehr davon.', tone: 'warn' };
    case 'storageFull':
      return {
        text: 'Deine Lager sind voll', detail: describeFull([event.good], nation), tone: 'warn',
        part: { id: event.good, describe: (ids) => describeFull(ids, nation) },
      };
    case 'trainingFinished':
      return { text: `${event.name} hat ausgelernt`, detail: `Neuer Beruf: ${PROFESSIONS[event.profession].name}`, tone: 'info' };
    case 'citizenBorn':
      return { text: `${event.name} gehört jetzt zum Dorf`, detail: 'Ein Träger mehr', tone: 'info' };
    case 'builderMissing':
      return { text: 'Einer Baustelle fehlt ein Baumeister', detail: 'Bilde in der Schule einen aus.', tone: 'warn' };
    case 'animalsEating':
      return { text: 'Tiere fressen deine Plantagen auf!', detail: 'Ein Jäger in der Nähe hält sie fern.', tone: 'warn' };
    case 'foodScarce':
      return { text: 'In einer Stadt wird die Nahrung knapp', detail: foodAdvice(nation), tone: 'warn' };
    case 'foodGone':
      return { text: 'Hungersnot', detail: `Alle arbeiten langsamer. ${foodAdvice(nation)}`, tone: 'warn' };
    case 'goldGone':
      return { text: 'Dein Gold ist aufgebraucht', detail: 'Pausierte Gebäude kosten keinen Unterhalt.', tone: 'warn' };
  }
}
