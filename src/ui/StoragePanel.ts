import type { GameController } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { describeConversion, describeConvertNow } from './buildingContent';
import { activeView, type CityView } from './cityView';
import { createBar, el, part, setAttr, setHidden, setText, setTip, setTipFacts, textButton } from './dom';
import { amountOf, goodIcon, LEVEL_WORDS, levelOf, playsRole, STORED_GOODS, type StoredGood } from './economyContent';
import { DELICACY_HINT, describeDelicacies, type Delicacy } from './delicacyContent';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import { createLines } from './lines';

export interface StoragePanel {
  readonly stock: HTMLElement;
  readonly converter: HTMLElement;
  show(): void;
}

const SLIDER_STEP = 5;

/** Was andere Völker herstellen und deine Händler mitgebracht haben. Fehlt, solange nichts davon da ist. */
export function createDelicacyList(): { element: HTMLElement; show(view: CityView): void } {
  const element = el('div', 'hud-delicacies');
  const lines = createLines<Delicacy>('ul', 'hud-stock', () => {
    const line = el('li');
    const name = el('span');
    const amount = el('b', 'hud-stock-amount');
    line.append(icon('luxury'), name, el('span'), amount);
    return {
      element: line,
      show(item) {
        setText(name, item.name);
        setText(amount, String(item.amount));
        setTip(line, item.name);
        setTipFacts(line, [item.origin, DELICACY_HINT]);
      },
    };
  });
  element.append(el('h4', 'hud-tier-title', 'Von den Nachbarn'), lines.element, el('p', 'hud-hint', DELICACY_HINT));
  return {
    element,
    show(view) {
      const items = describeDelicacies(view);
      setHidden(element, items.length === 0);
      lines.show(items);
    },
  };
}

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
      const view = activeView(game);
      const { nation, storage: { capacityPerGood } } = view.city;
      const level = levelOf(view, good);
      setHidden(element, !playsRole(view, good));
      const symbolName = goodIcon(good, nation);
      if (shownIcon !== symbolName) {
        shownIcon = symbolName;
        symbol.replaceChildren(icon(symbolName));
      }
      setAttr(element, 'data-level', level);
      setText(name, NATIONS[nation].goods[good]);
      setText(word, LEVEL_WORDS[level]);
      setText(value, String(amountOf(view, good)));
      setText(limit, `/${capacityPerGood}`);
      bar.set(capacityPerGood > 0 ? amountOf(view, good) / capacityPerGood : 0);
    };
  };
  const goods = STORED_GOODS.map(createGood);
  const treats = createDelicacyList();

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
    if (feedback.accept(game.convertNow(game.city.id), now)) show();
  });
  slider.addEventListener('input', () => {
    game.setConversion(game.city.id, Number(slider.value));
    show();
  });

  const show = (): void => {
    const view = activeView(game);
    for (const refresh of goods) refresh();
    treats.show(view);
    const value = String(Math.round(view.city.storage.specialToFoodPercent));
    if (slider.value !== value) slider.value = value;
    slider.style.setProperty('--fill', `${value}%`);
    setAttr(slider, 'aria-valuetext', `${value} Prozent`);
    setText(from, `${NATIONS[view.city.nation].goods.special} zu Nahrung`);
    setText(percent, `${value} %`);
    setText(explain, describeConversion(view));
    setTip(now, 'Sofort umwandeln');
    setTipFacts(now, [describeConvertNow(view)]);
  };

  return {
    stock: part('Lager', 'hud-part-stock', list, treats.element),
    converter: part('Umwandeln', 'hud-part-converter', share, slider, explain, now),
    show,
  };
}
