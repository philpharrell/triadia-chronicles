/** Der Marktplatz in einfachen Worten: was gehandelt wird, zu welchem Preis und warum gerade nichts geschieht. */
import { NATION_IDS, type GoodId, type TradeRule } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { FOOD_PER_SPECIAL } from '../data/rules';
import { BASE_PRICE, PRICE_RANGE } from '../data/trade';
import { sellFloor } from '../economy/market';
import { tradeOutlook, tradePartners, type TradeHalt, type TradeLine } from '../economy/tradeOutlook';
import type { Row } from './buildingContent';
import type { CityView } from './cityView';
import { amountOf, STORED_GOODS } from './economyContent';
import { STANCE_LABELS } from './labels';

export const TRADE_GOODS = STORED_GOODS;

type Direction = 'buy' | 'sell';

/** „Schokotörtchen und Honigmet“, das Luxusgut der beiden anderen Völker. */
function foreignNames(view: CityView, good: 'special' | 'luxury'): string {
  return NATION_IDS.filter((id) => id !== view.city.nation).map((id) => NATIONS[id].goods[good]).join(' und ');
}

const nameOf = ({ city }: CityView, good: GoodId): string => NATIONS[city.nation].goods[good];

/** Name der Ware in einem Geschäft. Eingekauftes trägt den Namen des Volkes, das es hergestellt hat. */
function dealName(view: CityView, good: GoodId, direction: Direction, { partner }: TradeLine): string {
  return direction === 'buy' && partner ? NATIONS[partner.nation].goods[good] : nameOf(view, good);
}

function describeHalt(view: CityView, good: GoodId, direction: Direction, line: TradeLine, halt: TradeHalt): string {
  const rule = view.city.trade[good];
  const who = line.partner?.name ?? 'Der Nachbar';
  const isBuying = direction === 'buy';
  switch (halt) {
    case 'noMarket': return 'Der Marktplatz ist noch nicht offen.';
    case 'noTrader': return 'Es fehlt ein Händler. Weise dem Marktplatz jemanden zu.';
    case 'noPartner': return 'Niemand kann gerade mit dir handeln. Dafür braucht der andere einen Marktplatz, und es darf kein Krieg sein.';
    case 'notInterested': return isBuying ? 'Niemand verkauft das gerade.' : 'Niemand möchte das gerade kaufen.';
    case 'price': return isBuying ? `${who} verlangt mehr. Erhöhe deinen Preis.` : `${who} zahlt weniger. Senke deinen Preis.`;
    case 'belowMinimum': return `Du hast nicht mehr als ${sellFloor(rule)}. So viel soll im Lager bleiben.`;
    case 'aboveMaximum': return `Du hast schon genug davon, eingestellt sind höchstens ${rule.maxStock}.`;
    case 'storageFull': return 'Dein Lager ist dafür voll.';
    case 'noGold': return 'Dein Gold reicht gerade nicht.';
    case 'partnerShort': return `${who} hat gerade selbst zu wenig davon.`;
    case 'partnerSupplied': return `${who} hat gerade genug davon.`;
    case 'partnerNoGold': return `${who} hat gerade zu wenig Gold.`;
  }
}

/** Das nächste Geschäft oder der Grund, warum keins zustande kommt. */
function describeLine(view: CityView, good: GoodId, direction: Direction, line: TradeLine): string {
  if (line.halt) return describeHalt(view, good, direction, line, line.halt);
  const goods = `${line.amount} ${dealName(view, good, direction, line)}`;
  const place = line.partner?.name ?? 'den Nachbarn';
  if (line.partner?.own) return direction === 'buy' ? `Als Nächstes: ${goods} aus ${place}, ohne Gold.` : `Als Nächstes: ${goods} nach ${place}, ohne Gold.`;
  return direction === 'buy' ? `Als Nächstes: ${goods} aus ${place} für ${line.gold} Gold.` : `Als Nächstes: ${goods} nach ${place} für ${line.gold} Gold.`;
}

export interface GoodSummary {
  good: GoodId;
  name: string;
  stock: number;
  /** Zwei, drei Worte: „kauft ein“, „wartet“. */
  state: string;
  /** `waiting`: eingeschaltet, aber gerade kommt kein Geschäft zustande. */
  tone: 'off' | 'running' | 'waiting';
}

export function describeTradeGood(view: CityView, good: GoodId): GoodSummary {
  const { buy, sell } = tradeOutlook(view.state, view.city.id, good);
  const base = { good, name: nameOf(view, good), stock: amountOf(view, good) };
  if (!buy && !sell) return { ...base, state: 'kein Handel', tone: 'off' };
  const words = buy && sell ? 'Kauf, Verkauf' : buy ? 'Einkauf' : 'Verkauf';
  const isRunning = buy?.halt === null || sell?.halt === null;
  return { ...base, state: isRunning ? words : 'wartet', tone: isRunning ? 'running' : 'waiting' };
}

export interface RuleModel {
  title: string;
  rule: Readonly<TradeRule>;
  /** Was als Nächstes geschieht oder woran es hakt. Leer, solange die Richtung aus ist. */
  buying: string;
  selling: string;
  /** Es kommt gerade kein Geschäft zustande. */
  buyWaits: boolean;
  sellWaits: boolean;
  /** Ordnet den eingestellten Preis ein. */
  price: string;
  /** Besonderheit dieser Ware, sonst leer. */
  note: string;
}

export function describePrice(good: GoodId, price: number): string {
  const usual = BASE_PRICE[good];
  if (price === usual) return 'Das ist der übliche Preis.';
  return price > usual
    ? `Üblich sind ${usual}. So findest du leichter Verkäufer, aber schwerer Käufer.`
    : `Üblich sind ${usual}. So findest du leichter Käufer, aber schwerer Verkäufer.`;
}

export function describeRule(view: CityView, good: GoodId): RuleModel {
  const rule = view.city.trade[good];
  const { buy, sell } = tradeOutlook(view.state, view.city.id, good);
  const note = good === 'luxury' ? `Eingekauft wird, was die Nachbarn herstellen: ${foreignNames(view, good)}. Das hebt die Stimmung stark.`
    : good === 'special' ? `Eingekaufte Ernte der Nachbarn wird bei dir zu Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. „Höchstens“ gilt dann für deine Nahrung.`
      : '';
  // Sonst kaufte die Stadt ihre eigene Ware im Kreis.
  const both = rule.buy && rule.sell ? `Du kaufst und verkaufst: Verkauft wird dann erst, was über ${sellFloor(rule)} liegt.` : '';
  return {
    title: nameOf(view, good), rule, note: [note, both].filter(Boolean).join(' '), price: describePrice(good, rule.price),
    buying: buy ? describeLine(view, good, 'buy', buy) : '',
    selling: sell ? describeLine(view, good, 'sell', sell) : '',
    buyWaits: buy !== null && buy.halt !== null,
    sellWaits: sell !== null && sell.halt !== null,
  };
}

export interface PricePreset { label: string; price: number }

/** Drei verständliche Vorgaben. Feiner geht es mit Plus und Minus. */
export function pricePresets(good: GoodId): PricePreset[] {
  const usual = BASE_PRICE[good];
  return [
    { label: 'Niedrig', price: Math.max(PRICE_RANGE.min, Math.floor(usual * 0.75)) },
    { label: 'Üblich', price: usual },
    { label: 'Hoch', price: Math.min(PRICE_RANGE.max, Math.ceil(usual * 1.25)) },
  ];
}

/** Mit wem gehandelt werden kann. */
export function describePartners({ state, city }: CityView): Row[] {
  return tradePartners(state, city.id).map(({ name, nation, own, stance, blocked }) => {
    const value = blocked === 'war' ? 'Krieg, kein Handel'
      : blocked === 'noMarket' ? 'hat keinen Marktplatz'
        : blocked === 'noTrader' ? 'es fehlt ein Händler'
          : own ? 'tauscht ohne Gold' : stance === 'peace' ? 'Frieden, bessere Preise' : STANCE_LABELS[stance];
    return { label: own ? `${name}, deine Stadt` : `${name}, ${NATIONS[nation].name}`, value };
  });
}

/** Händler dieser Stadt, die gerade auf Reisen sind. */
export function describeJourneys({ citizens }: CityView): Row[] {
  return citizens.filter(({ task }) => task === 'trade').map(({ id, name, nation, carrying }) => ({
    label: carrying ? `Trägt ${NATIONS[nation].goods[carrying]}` : 'Ohne Ware unterwegs', value: name, target: { kind: 'citizen', id },
  }));
}
