/** Meldungen über Truppen, Nachbarvölker und Handel. */
import type { DiplomaticStance, NationId, RealmState, SimEvent } from '../core/contracts';
import { STAR_BONUS } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { unitDef } from '../data/units';
import { formatPercent } from './format';
import { STANCE_LABELS, STAR_LABELS, withNation } from './labels';
import type { Message } from './messages';

type NeighbourKind = 'unitTrained' | 'unitLost' | 'unitPromoted' | 'underAttack' | 'stanceChanged' | 'offerReceived' | 'offerDeclined'
  | 'cityLost' | 'realmDefeated' | 'tradeDone';
export type NeighbourEvent = Extract<SimEvent, { kind: NeighbourKind }>;

/** Was das neue Verhältnis für den Alltag bedeutet. */
const STANCE_EFFECT: Readonly<Record<DiplomaticStance, string>> = {
  war: 'Jetzt dürfen beide Seiten angreifen. Händler reisen nicht mehr dorthin.',
  truce: 'Niemand greift an. Händler dürfen reisen.',
  peace: 'Niemand greift an, und im Handel bekommst du bessere Preise.',
};
const OFFERED: Readonly<Record<DiplomaticStance, string>> = { war: 'Krieg', truce: 'einen Waffenstillstand', peace: 'Frieden' };

/** Fremde Ware heißt in der Meldung nicht wie die eigene, sonst wäre unklar, wessen Genussmittel gemeint ist. */
function tradedGood({ good, gold }: Extract<SimEvent, { kind: 'tradeDone' }>, nation: NationId): string {
  if (gold < 0 && good === 'luxury') return 'Genussmittel der Nachbarn';
  if (gold < 0 && good === 'special') return 'Ernte der Nachbarn';
  return NATIONS[nation].goods[good];
}

function describeTrade(event: Extract<SimEvent, { kind: 'tradeDone' }>, nation: NationId): Message {
  const goods = `${Math.round(event.amount)} ${tradedGood(event, nation)}`;
  const price = `${Math.round(Math.abs(event.gold))} Gold`;
  const detail = event.gold > 0 ? `Verkauft: ${goods} für ${price}`
    : event.gold < 0 ? `Eingekauft: ${goods} für ${price}` : `In eine andere Stadt gebracht: ${goods}`;
  // Ein reger Marktplatz handelt mehrmals je Minute. Das sammelt eine einzige Zeile der Chronik.
  return { text: 'Dein Händler hat gehandelt', detail, tone: 'info', isQuiet: true, part: { id: detail, describe: (deals) => deals.join('. ') } };
}

export function describeNeighbourEvent(event: NeighbourEvent, { id: ownId, nation }: RealmState, realms: readonly RealmState[]): Message {
  const other = (realmId: number): NationId | null => realms.find(({ id }) => id === realmId)?.nation ?? null;
  const people = (realmId: number): string => {
    const id = other(realmId);
    return id ? `Die ${NATIONS[id].name}` : 'Die Nachbarn';
  };
  switch (event.kind) {
    case 'unitTrained':
      return { text: `${unitDef(event.unitId).name} ist einsatzbereit`, detail: 'Anklicken und mit Rechtsklick losschicken.', tone: 'info' };
    case 'unitLost':
      return { text: 'Du hast eine Einheit verloren', detail: unitDef(event.unitId).name, tone: 'warn' };
    case 'unitPromoted':
      return {
        text: `${unitDef(event.unitId).name}: ${STAR_LABELS[event.star]}`, tone: 'info',
        detail: `Mehr Erfahrung bringt ${formatPercent(STAR_BONUS[event.star])} mehr Schaden und Heilung.`,
      };
    case 'underAttack':
      return { text: 'Deine Stadt wird angegriffen', detail: `${event.city}: Hier klicken und hinsehen.`, tone: 'warn' };
    case 'stanceChanged':
      return {
        text: `${STANCE_LABELS[event.stance]} ${withNation(other(event.realmId))}`, detail: STANCE_EFFECT[event.stance],
        tone: event.stance === 'war' ? 'warn' : 'info', leads: { to: 'neighbours' },
      };
    case 'offerReceived':
      return {
        text: `${people(event.realmId)} bieten dir ${OFFERED[event.stance]} an`, detail: 'Hier klicken und antworten.',
        tone: 'info', leads: { to: 'neighbours' },
      };
    case 'offerDeclined':
      return {
        text: `${people(event.realmId)} lehnen ab`, detail: `Du hattest ${OFFERED[event.stance]} angeboten. Versuche es später noch einmal.`,
        tone: 'info', leads: { to: 'neighbours' },
      };
    case 'cityLost':
      return event.own
        ? { text: `Du hast ${event.name} verloren`, detail: 'Das Rathaus ist gefallen. Ohne Rathaus gibt es keine Stadt.', tone: 'warn' }
        : { text: `${event.name} ist gefallen`, detail: 'Die Stadt gehörte einem Nachbarvolk.', tone: 'info' };
    case 'realmDefeated':
      if (event.realmId === ownId) return { text: 'Dein Volk hat keine Stadt mehr', detail: 'Im Menü kannst du eine neue Welt beginnen.', tone: 'warn' };
      return { text: `${people(event.realmId)} sind besiegt`, detail: 'Sie haben keine Stadt mehr.', tone: 'info', leads: { to: 'neighbours' } };
    case 'tradeDone': return describeTrade(event, nation);
  }
}
