import type { BuildGood, BuildingId, GoodId, NationId, RealmState, Refusal, SimEvent, Wish } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { STORED_GOODS } from './economyContent';
import { asObject } from './labels';
import { buildingForWish, type Lead } from './leads';
import { describeNeighbourEvent } from './neighbourMessages';
import { buildAdvice, describeUnlocks, foodAdvice } from './unlockContent';

/** Ein ganzer Satz je Ablehnung. Fehlt einer, meldet das der Compiler. */
export const REFUSALS: Readonly<Record<Refusal, string>> = {
  outsideTerritory: 'Das liegt außerhalb deines Hoheitsgebiets.',
  unexplored: 'Dieses Gebiet ist noch unerforscht.',
  water: 'Auf Wasser kannst du nicht bauen.',
  building: 'Hier steht schon ein Gebäude.',
  doorway: 'Hier ist der Eingang des Nachbarn. Er muss frei bleiben.',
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
  nearCity: 'Das ist zu nah an einer Stadt. Suche weiter draußen.',
  supplies: `Im Lager fehlt etwas: Eine neue Stadt braucht ${FOUNDING_SUPPLIES.wood} Holz, ${FOUNDING_SUPPLIES.stone} Stein `
    + `und ${FOUNDING_SUPPLIES.food} Nahrung.`,
  unknownTech: 'Das musst du erst erforschen.',
  alreadyKnown: 'Das ist schon erforscht.',
  notFounder: 'Eine Stadt kann nur ein Stadtgründer gründen.',
  intact: 'Hier ist nichts beschädigt.',
  lastCity: 'Deine letzte Stadt muss bleiben.',
  doorBlocked: 'Auf dieser Seite ist der Eingang versperrt. Dreh das Haus.',
  notOwn: 'Das gehört einem Nachbarvolk.',
  weapons: 'Dir fehlen Waffen. Eine Schmiede stellt sie aus Eisen her.',
  noEmbassy: 'Dafür brauchst du eine Botschaft, in der ein Diplomat arbeitet.',
  sameStance: 'So steht ihr schon zueinander.',
  atWar: 'Ihr seid im Krieg. Biete zuerst einen Waffenstillstand an.',
  offerPending: 'Dein Angebot ist schon dort. Warte auf die Antwort.',
  outpostFull: 'Hier ist kein Platz mehr für weitere Schützen.',
  defeated: 'Dieses Volk ist schon besiegt.',
  outOfReach: 'Dorthin kommt keiner deiner Arbeiter.',
};

export type Tone = 'info' | 'warn';

export interface Message {
  text: string;
  /** Zusatz in kleiner Schrift, leer wenn nicht nötig. */
  detail: string;
  tone: Tone;
  /** Ein Klick öffnet das Menü dieses Gebäudes am Ort der Meldung. */
  opens?: BuildingId;
  /** Sonst führt ein Klick hierher. */
  leads?: Lead;
  /** Betrifft das Ereignis eins von mehreren Dingen, sammelt eine einzige Meldung alle und beschreibt sie zusammen. */
  part?: MessagePart;
  /** Alltägliches: Es steht nur in der Chronik und blendet nichts ein. */
  isQuiet?: boolean;
}

export interface MessagePart { id: string; describe(ids: readonly string[]): string }

/** „Holz“, „Holz und Stein“, „Holz, Stein und Nahrung“. */
function listOf(names: readonly string[]): string {
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

/** Volle Waren in der Reihenfolge der Ressourcenleiste. */
function describeFull(ids: readonly string[], realm: RealmState): string {
  const { nation } = realm;
  const names = STORED_GOODS.filter((good) => ids.includes(good)).map((good) => NATIONS[nation].goods[good]);
  return `${listOf(names)}: ${buildAdvice(realm, 'warehouse')}`;
}

const MATERIAL: Readonly<Record<BuildGood, string>> = { wood: 'Holz', stone: 'Stein' };

/** Wortlaut aus 01_GAME_DESIGN_1TO1.md, Abschnitt E. */
const WISHES: Readonly<Partial<Record<Wish, string>>> = {
  tavern: 'ein Wirtshaus', newsstand: 'einen Zeitungsstand', police: 'eine Polizei', temple: 'einen Tempel',
  theater: 'ein Theater', library: 'eine Bibliothek', luxury: 'mehr Luxusgüter',
};

/** Weg zu einem Wunsch, mit den Namen des eigenen Volkes. */
function describeWish(wish: Wish, realm: RealmState): Message {
  const { nation } = realm;
  const text = `Deine Bevölkerung wünscht sich ${WISHES[wish] ?? BUILDINGS[buildingForWish(wish)].names[nation]}`;
  const good = wish === 'luxury' ? `Gemeint ist ${NATIONS[nation].goods.luxury}. ` : '';
  return { text, detail: `${good}${buildAdvice(realm, buildingForWish(wish))}`, tone: 'info', leads: { to: 'wish', wish } };
}

const lootName = (loot: GoodId | 'gold', nation: NationId): string => (loot === 'gold' ? 'Gold' : NATIONS[nation].goods[loot]);

/** Meldungstext je Ereignis. Vorgegebene Meldungen stehen wörtlich wie in 01_GAME_DESIGN_1TO1.md. */
/** `isRaided`: Die Stadt wird gerade angegriffen, dann ist nicht der Verfall schuld. */
export function describeEvent(event: SimEvent, realm: RealmState, realms: readonly RealmState[] = [realm], isRaided = false): Message {
  const { nation } = realm;
  switch (event.kind) {
    case 'buildingFinished':
      return { text: `${BUILDINGS[event.building].names[nation]} ist fertig`, detail: '', tone: 'info', opens: event.building };
    case 'buildingDemolished':
      return { text: `${BUILDINGS[event.building].names[nation]} abgerissen`, detail: '', tone: 'info' };
    case 'buildingDecaying':
      return {
        text: 'Ein Gebäude verfällt', tone: 'warn', opens: event.building,
        detail: `${BUILDINGS[event.building].names[nation]}: Hier klicken und restaurieren.`,
      };
    case 'vandalism':
      return {
        text: 'Kriminelle haben ein Gebäude beschädigt', tone: 'warn', opens: event.building,
        detail: `${BUILDINGS[event.building].names[nation]}: Hier klicken und restaurieren.`,
      };
    case 'buildingCollapsed':
      return {
        text: 'Ein Gebäude ist eingestürzt', tone: 'warn', leads: { to: 'overview' },
        detail: `${BUILDINGS[event.building].names[nation]}. ${isRaided ? 'Angreifer haben es zerstört.' : 'Bessere Stimmung hält den Verfall auf.'}`,
      };
    case 'operatorMissing': {
      const { names, operator } = BUILDINGS[event.building];
      const wanted = operator ? `: Hier klicken und einen ${asObject(operator)} zuweisen.` : '';
      return { text: 'Dem Gebäude fehlt ein Betreiber', detail: `${names[nation]}${wanted}`, tone: 'warn', opens: event.building };
    }
    case 'operationStarted':
      return { text: 'Ein Gebäude hat seinen Betrieb aufgenommen', detail: BUILDINGS[event.building].names[nation], tone: 'info' };
    case 'materialsMissing':
      return { text: `Einer Baustelle fehlt ${MATERIAL[event.good]}`, detail: 'Im Lager ist nichts mehr davon.', tone: 'warn' };
    case 'storageFull':
      return {
        text: 'Deine Lager sind voll', detail: describeFull([event.good], realm), tone: 'warn',
        part: { id: event.good, describe: (ids) => describeFull(ids, realm) },
      };
    case 'trainingFinished':
      return { text: `${event.name} hat ausgelernt`, detail: `Neuer Beruf: ${PROFESSIONS[event.profession].name}`, tone: 'info' };
    case 'citizenBorn':
      return { text: `${event.name} gehört jetzt zum Dorf`, detail: 'Ein Träger mehr', tone: 'info' };
    case 'builderMissing':
      return { text: 'Einer Baustelle fehlt ein Baumeister', detail: 'Bilde in der Schule einen aus.', tone: 'warn', leads: { to: 'school' } };
    case 'clearingDone':
      return { text: 'Der Platz ist frei', detail: 'Alles Vorgemerkte ist weggeräumt.', tone: 'info' };
    case 'animalsEating':
      return { text: 'Tiere fressen deine Plantagen auf!', detail: 'Ein Jäger in der Nähe hält sie fern.', tone: 'warn' };
    case 'foodScarce':
      return { text: 'In einer Stadt wird die Nahrung knapp', detail: foodAdvice(realm), tone: 'warn', leads: { to: 'overview' } };
    case 'foodGone':
      return { text: 'Hungersnot', detail: `Alle arbeiten langsamer. ${foodAdvice(realm)}`, tone: 'warn', leads: { to: 'overview' } };
    case 'goldGone':
      return {
        text: 'Dein Gold ist aufgebraucht', detail: 'Pausierte Gebäude kosten keinen Unterhalt.', tone: 'warn', leads: { to: 'overview' },
      };
    case 'wish': return describeWish(event.wish, realm);
    case 'motivationLow':
      return {
        text: 'Die Stimmung in der Stadt ist schlecht', detail: 'Hier klicken und nachsehen, was hilft.', tone: 'warn', leads: { to: 'overview' },
      };
    case 'crimeRising':
      return {
        text: 'Die Kriminalität steigt', detail: buildAdvice(realm, 'police'), tone: 'warn', leads: { to: 'wish', wish: 'police' },
      };
    case 'theft':
      return {
        text: 'Du wurdest bestohlen', detail: `Weg sind ${Math.ceil(event.amount)} ${lootName(event.loot, nation)}. Polizisten fangen die Diebe.`,
        tone: 'warn', leads: { to: 'wish', wish: 'police' },
      };
    case 'criminalCaught':
      return { text: 'Ein Krimineller wurde gefasst', detail: '', tone: 'info' };
    case 'researchFinished': {
      const { gains } = describeUnlocks(TECHNOLOGIES[event.tech], nation);
      return {
        text: `${TECHNOLOGIES[event.tech].name} ist erforscht`, tone: 'info', leads: { to: 'research', tech: event.tech },
        detail: `Neu: ${gains.join(', ')}`,
      };
    }
    case 'noResearchBudget':
      return { text: 'Du investierst nichts in Forschung', detail: 'Hier klicken und Gold dafür einstellen.', tone: 'warn', leads: { to: 'research' } };
    case 'noResearchTarget':
      return { text: 'Deine Forscher haben nichts zu tun', detail: 'Hier klicken und etwas auswählen.', tone: 'warn', leads: { to: 'research' } };
    case 'cityFounded':
      return { text: `${event.name} ist gegründet`, detail: 'Deine neue Stadt hat schon ein Rathaus.', tone: 'info', opens: 'townHall' };
    default: return describeNeighbourEvent(event, realm, realms);
  }
}
