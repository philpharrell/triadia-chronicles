import type { GameController, GoodId, TradeRule } from '../core/contracts';
import { activeView } from './cityView';
import { el, part, setAttr, setHidden, setPressed, setText, setTip } from './dom';
import { goodIcon, playsRole } from './economyContent';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import {
  describeJourneys, describePartners, describeRule, describeTradeGood, pricePresets, TRADE_GOODS,
} from './marketContent';
import { createRowList } from './RowList';
import { createStepper } from './Stepper';

export interface MarketPanel {
  readonly goods: HTMLElement;
  readonly rule: HTMLElement;
  readonly partners: HTMLElement;
  show(): void;
}

const STOCK_STEP = 5;

/** Links die Waren, daneben die Regel der gewählten Ware und mit wem gehandelt wird. */
export function createMarketPanel(game: GameController, feedback: Feedback): MarketPanel {
  let chosen: GoodId = 'wood';
  const change = (next: Partial<TradeRule>, control: HTMLElement): void => {
    if (feedback.accept(game.setTradeRule(game.city.id, chosen, next), control)) show();
  };

  const grid = el('div', 'hud-trade-goods');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Ware wählen');
  const goods = TRADE_GOODS.map((good) => {
    const button = el('button', 'hud-trade-good');
    button.type = 'button';
    const symbol = el('span', 'hud-stock-icon');
    const name = el('strong');
    const stock = el('b', 'hud-count');
    const state = el('small');
    button.append(symbol, name, stock, state);
    button.addEventListener('click', () => {
      chosen = good;
      show();
    });
    grid.append(button);
    let shownIcon = '';
    return (): void => {
      const view = activeView(game);
      const model = describeTradeGood(view, good);
      const symbolName = goodIcon(good, view.city.nation);
      if (shownIcon !== symbolName) {
        shownIcon = symbolName;
        symbol.replaceChildren(icon(symbolName));
      }
      // Eisen und Waffen erst zeigen, wenn es sie gibt oder jemand damit handelt.
      setHidden(button, !playsRole(view, good) && model.tone === 'off' && good !== 'luxury');
      setPressed(button, good === chosen);
      setAttr(button, 'data-tone', model.tone);
      setText(name, model.name);
      setText(stock, String(model.stock));
      setText(state, model.state);
      setAttr(button, 'aria-label', `${model.name}, ${model.stock} im Lager, ${model.state}`);
    };
  });

  /** Eine Richtung: Schalter, Grenze und was gerade geschieht. */
  const createDirection = (key: 'buy' | 'sell', caption: string, limitText: string, limitKey: 'maxStock' | 'minStock'): {
    element: HTMLElement; show(rule: TradeRule, report: string, waits: boolean): void;
  } => {
    const element = el('div', 'hud-trade-side');
    const toggle = el('button', 'hud-chip hud-trade-toggle');
    toggle.type = 'button';
    toggle.append(icon('check'), caption);
    let isOn = false;
    toggle.addEventListener('click', () => change({ [key]: !isOn }, toggle));
    const limit = el('span', 'hud-trade-limit');
    const stepper = createStepper(limitText, STOCK_STEP, (value) => change({ [limitKey]: value }, limit));
    limit.append(el('span', '', limitText), stepper.element);
    const text = el('p', 'hud-hint');
    element.append(toggle, limit, text);
    return {
      element,
      show(rule, report, waits) {
        isOn = rule[key];
        setPressed(toggle, isOn);
        setTip(toggle, isOn ? `${caption} ausschalten` : `${caption} einschalten`);
        limit.classList.toggle('is-off', !isOn);
        stepper.show(rule[limitKey]);
        setText(text, report || (key === 'buy' ? 'Ausgeschaltet: Es wird nichts eingekauft.' : 'Ausgeschaltet: Es wird nichts verkauft.'));
        text.classList.toggle('is-short', waits);
      },
    };
  };
  const buying = createDirection('buy', 'Einkaufen', 'höchstens im Lager', 'maxStock');
  const selling = createDirection('sell', 'Verkaufen', 'mindestens behalten', 'minStock');

  const presets = el('span', 'hud-trade-presets');
  const presetChips = pricePresets(chosen).map((_, index) => {
    const chip = el('button', 'hud-chip');
    chip.type = 'button';
    chip.addEventListener('click', () => {
      const preset = pricePresets(chosen)[index];
      if (preset) change({ price: preset.price }, chip);
    });
    presets.append(chip);
    return chip;
  });
  const priceStepper = createStepper('Preis je Stück', 1, (price) => change({ price }, priceStepper.element));
  const priceLine = el('div', 'hud-trade-price');
  priceLine.append(el('span', '', 'Preis je Stück'), priceStepper.element, presets);
  const priceText = el('p', 'hud-hint');
  const note = el('p', 'hud-hint');
  const rule = part('', 'hud-part-rule', buying.element, selling.element, priceLine, priceText, note);
  const ruleTitle = rule.querySelector<HTMLElement>('.hud-heading') ?? rule;

  const partnerRows = createRowList(game);
  const journeys = createRowList(game);
  const idle = el('p', 'hud-hint', 'Gerade ist niemand mit Waren unterwegs.');
  const partners = part('Handelspartner', 'hud-part-partners', partnerRows.element, el('h3', 'hud-heading', 'Unterwegs'), journeys.element, idle);

  const show = (): void => {
    const view = activeView(game);
    for (const refresh of goods) refresh();
    const model = describeRule(view, chosen);
    setText(ruleTitle, `Handel mit ${model.title}`);
    buying.show(model.rule, model.buying, model.buyWaits);
    selling.show(model.rule, model.selling, model.sellWaits);
    priceStepper.show(model.rule.price);
    pricePresets(chosen).forEach(({ label, price }, index) => {
      const chip = presetChips[index];
      if (!chip) return;
      setText(chip, label);
      setPressed(chip, price === model.rule.price);
      setTip(chip, `${price} Gold je Stück`);
    });
    setText(priceText, model.price);
    setText(note, model.note);
    setHidden(note, model.note === '');
    partnerRows.show(describePartners(view));
    const travelling = describeJourneys(view);
    journeys.show(travelling);
    setHidden(idle, travelling.length > 0);
    setHidden(journeys.element, travelling.length === 0);
  };

  return { goods: part('Waren', 'hud-part-goods', grid), rule, partners, show };
}
