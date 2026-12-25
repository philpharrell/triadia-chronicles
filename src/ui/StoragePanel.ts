import type { GameController } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { describeConversion, describeConvertNow } from './buildingContent';
import { createBar, el, part, setAttr, setText, setTip, setTipFacts, textButton } from './dom';
import { amountOf, goodIcon, LEVEL_WORDS, levelOf, STORED_GOODS, type StoredGood } from './economyContent';
import type { Feedback } from './Feedback';
import { icon } from './icons';

export interface StoragePanel {
  readonly stock: HTMLElement;
  readonly converter: HTMLElement;
  show(): void;
}

const SLIDER_STEP = 5;

/** Bestand aller Waren und der Umwandler von Spezialrohstoff zu Nahrung. */
export function createStoragePanel(game: GameController, feedback: Feedback): StoragePanel {
  const list = el('ul', 'hud-stock');
  const createGood = (good: StoredGood): (() => void) => {
    const element = el('li');
    const symbol = el('span', 'hud-stock-icon');
    const name = el('span');
    const word = el('span', 'hud-res-word');
    const value = el('b');
    const limit = el('small');
    const amount = el('span', 'hud-stock-amount');
    amount.append(value, limit);
    const bar = createBar();
    element.append(symbol, name, word, amount, bar.element);
    list.append(element);
    let shownIcon = '';
    return () => {
      const { state } = game;
      const { nation } = state.settlement;
      const { capacityPerGood } = state.storage;
      const level = levelOf(state, good);
      const symbolName = goodIcon(good, nation);
      if (shownIcon !== symbolName) {
        shownIcon = symbolName;
        symbol.replaceChildren(icon(symbolName));
      }
      setAttr(element, 'data-level', level);
      setText(name, NATIONS[nation].goods[good]);
      setText(word, LEVEL_WORDS[level]);
      setText(value, String(amountOf(state, good)));
      setText(limit, `/${capacityPerGood}`);
      bar.set(capacityPerGood > 0 ? amountOf(state, good) / capacityPerGood : 0);
    };
  };
  const goods = STORED_GOODS.map(createGood);

  const share = el('span', 'hud-share');
  const from = el('span');
  const percent = el('b');
  share.append(from, percent);
  const slider = el('input', 'hud-slider');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = String(SLIDER_STEP);
  slider.setAttribute('aria-label', 'Anteil der Ernte, der zu Nahrung wird');
  const explain = el('p', 'hud-hint');
  const now = textButton('swap', 'Sofort umwandeln', 'hud-quiet', () => {
    if (feedback.accept(game.convertNow(), now)) show();
  });
  slider.addEventListener('input', () => {
    game.setConversion(Number(slider.value));
    show();
  });

  const show = (): void => {
    const { state } = game;
    for (const refresh of goods) refresh();
    const value = String(Math.round(state.storage.specialToFoodPercent));
    if (slider.value !== value) slider.value = value;
    slider.style.setProperty('--fill', `${value}%`);
    setAttr(slider, 'aria-valuetext', `${value} Prozent`);
    setText(from, `${NATIONS[state.settlement.nation].goods.special} zu Nahrung`);
    setText(percent, `${value} %`);
    setText(explain, describeConversion(state));
    setTip(now, 'Sofort umwandeln');
    setTipFacts(now, [describeConvertNow(state)]);
  };

  return {
    stock: part('Lager', 'hud-part-stock', list),
    converter: part('Umwandeln', 'hud-part-converter', share, slider, explain, now),
    show,
  };
}
