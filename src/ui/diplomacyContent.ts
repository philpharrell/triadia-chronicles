/** Nachbarvölker in einfachen Worten: Verhältnis, Angebote, Botschaft und was ein Krieg bedeutet. */
import { Fog, type DiplomaticStance, type NationId, type RealmState, type SimState, type TilePos } from '../core/contracts';
import { citiesOf, playerRealm, realmById, stanceBetween } from '../core/realm';
import { NATIONS } from '../data/nations';
import { attitudeOf, nextOffer } from '../diplomacy/attitude';
import { viewOfCity, type CityView } from './cityView';
import { fogAt } from './fogView';
import { formatDuration } from './format';
import { leadToBuilding, type Lead } from './leads';
import { withNation } from './labels';
import { buildAdvice } from './unlockContent';

const STANCE_TEXT: Readonly<Record<DiplomaticStance, string>> = {
  war: 'Ihr kämpft gegeneinander. Ihre Truppen können dein Dorf angreifen, deine ihres.',
  truce: 'Niemand greift an. Händler dürfen reisen.',
  peace: 'Niemand greift an. Im Handel bekommst du bessere Preise.',
};

export interface EmbassyReport {
  /** Verhandeln geht. */
  ready: boolean;
  text: string;
  /** Was dafür noch zu tun ist. */
  action: { label: string; lead: Lead } | null;
}

/** Ob eine der eigenen Städte verhandeln kann, sonst der nächste Schritt dorthin. */
export function describeEmbassy(view: CityView): EmbassyReport {
  const { state, realm } = view;
  const embassies = citiesOf(state, realm.id).flatMap(({ buildings }) => buildings).filter(({ type }) => type === 'embassy');
  if (embassies.some(({ status }) => status === 'active')) {
    return { ready: true, text: 'Deine Botschaft ist besetzt. Du kannst verhandeln und bekommst Angebote.', action: null };
  }
  const [embassy] = embassies;
  if (embassy) {
    const text = embassy.status === 'site' ? 'Deine Botschaft ist noch im Bau. Danach braucht sie einen Diplomaten.'
      : embassy.paused ? 'Deine Botschaft ist pausiert. So lange kannst du nicht verhandeln.'
        : 'Deiner Botschaft fehlt ein Diplomat. Ohne ihn kannst du nicht verhandeln.';
    return { ready: false, text, action: { label: 'Zur Botschaft', lead: { to: 'building', id: embassy.id } } };
  }
  const lead = leadToBuilding(view, 'embassy');
  return {
    ready: false, text: `Zum Verhandeln brauchst du eine Botschaft mit einem Diplomaten. ${buildAdvice(realm, 'embassy')}`,
    action: { label: lead.to === 'research' ? 'Zur Forschung' : 'Botschaft bauen', lead },
  };
}

export interface OfferView { id: number; text: string; effect: string; left: string }

export interface NeighbourModel {
  realmId: number;
  nation: NationId;
  name: string;
  stance: DiplomaticStance;
  stanceText: string;
  defeated: boolean;
  /** Ort ihres Rathauses, null solange du es nicht entdeckt hast. */
  place: TilePos | null;
  placeText: string;
  /** Angebot dieses Volkes an dich. */
  offer: OfferView | null;
  /** Dein eigenes Angebot, das noch auf Antwort wartet, sonst leer. */
  pending: string;
  /** Was du als Nächstes anbieten kannst, null im Frieden. */
  proposal: 'truce' | 'peace' | null;
  /** Wie sie zu diesem Angebot stehen, sonst leer. */
  attitude: string;
}

const OFFERS: Readonly<Record<'truce' | 'peace', string>> = { truce: 'einen Waffenstillstand', peace: 'Frieden' };
export const PROPOSAL_LABELS: Readonly<Record<'truce' | 'peace', string>> = { truce: 'Waffenstillstand anbieten', peace: 'Frieden anbieten' };

function describeNeighbour(state: SimState, realm: RealmState): NeighbourModel {
  const player = playerRealm(state).id;
  const { name } = NATIONS[realm.nation];
  const stance = stanceBetween(state, player, realm.id);
  const left = (expiresAt: number): string => formatDuration(expiresAt - state.clock.seconds);
  const offer = state.offers.find(({ from, to }) => from === realm.id && to === player);
  const own = state.offers.find(({ from, to }) => from === player && to === realm.id);
  const [city] = citiesOf(state, realm.id);
  const proposal = realm.defeated ? null : nextOffer(state, realm.id, player);
  const isFound = city !== undefined && fogAt(state, city.center) !== Fog.Hidden;
  return {
    realmId: realm.id, nation: realm.nation, name, stance, defeated: realm.defeated,
    stanceText: realm.defeated ? 'Sie haben keine Stadt mehr.' : STANCE_TEXT[stance],
    place: isFound ? city.center : null,
    placeText: realm.defeated ? '' : isFound ? `Ihr Dorf heißt ${city.name}.` : 'Du hast ihr Dorf noch nicht entdeckt. Ein Späher findet es.',
    offer: offer ? { id: offer.id, text: `Sie bieten dir ${OFFERS[offer.stance]} an.`, effect: STANCE_TEXT[offer.stance], left: `Gilt noch ${left(offer.expiresAt)}` } : null,
    pending: own ? `Du hast ${OFFERS[own.stance]} angeboten. Antwort spätestens in ${left(own.expiresAt)}.` : '',
    proposal,
    attitude: proposal && !own ? attitudeOf(state, realm.id, player, proposal).text : '',
  };
}

export const describeNeighbours = (state: SimState): NeighbourModel[] => (
  state.realms.filter(({ id }) => id !== playerRealm(state).id).map((realm) => describeNeighbour(state, realm))
);

export const hasOpenOffer = (state: SimState): boolean => state.offers.some(({ to }) => to === playerRealm(state).id);

/** Rückfrage vor einer Kriegserklärung: jede Folge ein Satz, die schwerste zuerst. */
export function describeWarQuestion(state: SimState, realmId: number): { question: string; consequences: string[] } {
  const realm = playerRealm(state);
  const [city] = citiesOf(state, realm.id);
  const other = realmById(state, realmId)?.nation ?? null;
  const count = (id: number): number => state.units.filter((unit) => unit.realmId === id).length;
  const troops = count(realm.id);
  const guards = count(realmId);
  const consequences = ['Der Krieg beginnt sofort. Ihre Truppen dürfen dann dein Dorf angreifen und Gebäude zerstören.'];
  if (city && !describeEmbassy(viewOfCity(state, city)).ready) {
    consequences.push('Du hast keine besetzte Botschaft. Ohne sie kannst du den Krieg nicht beenden: Du kannst nichts anbieten und bekommst keine Angebote.');
  }
  if (troops === 0) consequences.push('Du hast keine Truppen, die dein Dorf verteidigen.');
  else if (troops <= guards) consequences.push(`Ihr Dorf bewachen etwa ${guards} Kämpfer, du hast ${troops}. Für einen Angriff solltest du mehr haben als sie.`);
  consequences.push('Eure Händler reisen nicht mehr zueinander.', 'Fällt dein letztes Rathaus, ist das Spiel verloren.');
  return { question: `Wirklich Krieg ${withNation(other)} beginnen?`, consequences };
}
