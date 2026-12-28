import type { GameController } from '../core/contracts';
import { populationRows } from './buildingContent';
import { activeView } from './cityView';
import { createBar, createThrottle, el, iconButton, part, setAttr, setHidden, setText, setTip, textButton, type HudPart } from './dom';
import { formatSigned } from './format';
import { icon } from './icons';
import type { Lead, Navigate } from './leads';
import { createLines, type Line } from './lines';
import { MONEY_HINT, MONEY_TITLE, moneyRows } from './moneyContent';
import {
  cityRestorePrice, describeCauses, describeCrime, describeMood, describeNextSteps, describeWishes, moodLevel,
  type MoodCause, type NextStep, type WishLine,
} from './moodContent';
import type { Feedback } from './Feedback';
import { createRowList } from './RowList';
import { withRoom } from './roomContent';

export interface OverviewPanel extends HudPart { refresh(): void }

/** Wie es der Stadt geht, warum, und was als Nächstes hilft. */
export function createOverviewPanel(
  game: GameController, feedback: Feedback, navigate: Navigate, onClose: () => void,
): OverviewPanel {
  const element = el('section', 'hud-card hud-panel hud-overview');
  element.id = 'hud-panel-overview';
  const title = el('h2', 'hud-title');
  const restore = textButton('restore', '', 'hud-quiet', () => {
    if (feedback.accept(game.restoreAll(game.city.id), restore)) refresh();
  });
  const restoreText = restore.querySelector('span') ?? restore;
  setTip(restore, 'Alle Gebäude in Stadt restaurieren');
  const hall = textButton('home', 'Zum Rathaus', 'hud-quiet hud-overview-hall', () => navigate({ to: 'hall' }));
  const header = el('header', 'hud-panel-header');
  header.append(title, restore, hall, iconButton('close', 'Übersicht schließen', onClose, 'cancel'));

  const steps = createLines<NextStep>('ul', 'hud-next', () => {
    let lead: Lead = { to: 'overview' };
    const line = el('li');
    const button = el('button', 'hud-next-step');
    button.type = 'button';
    const text = el('span');
    button.append(icon('target'), text);
    button.addEventListener('click', () => navigate(lead));
    line.append(button);
    return {
      element: line,
      show(step) {
        ({ lead } = step);
        setText(text, step.text);
        button.classList.toggle('is-urgent', step.urgent);
      },
    };
  });

  const moodWord = el('b');
  const mood = el('p', 'hud-share');
  mood.append(el('span', '', 'Motivation'), moodWord);
  const moodBar = createBar();
  const moodEffect = el('p', 'hud-hint');
  const causes = createLines<MoodCause>('ul', 'hud-causes', () => {
    let lead: Lead | null = null;
    const line = el('li');
    const name = el('span');
    const points = el('b');
    const advice = el('button', 'hud-link');
    advice.type = 'button';
    advice.addEventListener('click', () => { if (lead) navigate(lead); });
    line.append(name, points, advice);
    return {
      element: line,
      show(cause) {
        ({ lead } = cause);
        setText(name, cause.name);
        setText(points, formatSigned(cause.points));
        setAttr(line, 'data-sign', cause.points < 0 ? 'minus' : 'plus');
        setText(advice, cause.advice);
        setHidden(advice, cause.advice === '');
      },
    };
  });

  const wishes = createLines<WishLine>('ul', 'hud-wishes', (): Line<WishLine> => {
    let shown: WishLine | null = null;
    const line = el('li');
    const name = el('strong');
    const text = el('small');
    const go = el('button', 'hud-chip');
    go.type = 'button';
    go.addEventListener('click', () => { if (shown) navigate({ to: 'wish', wish: shown.wish }); });
    line.append(name, go, text);
    return {
      element: line,
      show(wish) {
        shown = wish;
        setText(name, wish.name);
        setText(text, wish.text);
        setText(go, wish.label);
        setAttr(go, 'aria-label', `${wish.label}: ${wish.name}`);
      },
    };
  });
  const noWishes = el('p', 'hud-hint', 'Im Moment fehlt deinen Bürgern nichts.');
  const crimeValue = el('b');
  const crime = el('p', 'hud-share');
  crime.append(el('span', '', 'Kriminalität'), crimeValue);
  const crimeText = el('p', 'hud-hint');
  const people = createRowList(game);
  const money = createRowList(game);

  const body = el('div', 'hud-overview-body');
  const column = (...parts: HTMLElement[]): HTMLElement => {
    const group = el('div', 'hud-overview-column');
    group.append(...parts);
    return group;
  };
  body.append(
    column(part('Das hilft jetzt', 'hud-part-next', steps.element), part('Bürger und Nahrung', 'hud-part-people', people.element)),
    column(part('Stimmung', 'hud-part-mood', mood, moodBar.element, moodEffect, causes.element)),
    column(part('Wünsche', 'hud-part-wishes', noWishes, wishes.element, crime, crimeText), part(MONEY_TITLE, 'hud-part-money', money.element, el('p', 'hud-hint', MONEY_HINT))),
  );
  element.append(header, body);

  function refresh(): void {
    const view = activeView(game);
    const { morale: { motivation }, name } = view.city;
    setAttr(element, 'aria-label', `Übersicht von ${name}`);
    setText(title, name);
    const price = cityRestorePrice(view);
    setHidden(restore, price === 0);
    setText(restoreText, `Alles restaurieren, ${price} Gold`);
    steps.show(withRoom(view, describeNextSteps(view), (type) => game.hasRoom(type)));
    const { word, effect } = describeMood(view);
    setText(moodWord, `${word}, ${Math.round(motivation)} %`);
    setAttr(moodBar.element, 'data-mood', moodLevel(motivation));
    moodBar.set(motivation / 100);
    setText(moodEffect, effect);
    causes.show(describeCauses(view));
    const wanted = describeWishes(view);
    wishes.show(wanted);
    setHidden(noWishes, wanted.length > 0);
    const { value, text } = describeCrime(view);
    setText(crimeValue, value);
    setText(crimeText, text);
    people.show(populationRows(view));
    money.show(moneyRows(view));
  }
  refresh();

  const due = createThrottle(0.3);
  const offs = [
    game.on('cityChanged', refresh), game.on('stateReplaced', refresh),
  ];
  return {
    element,
    refresh,
    update(dt) { if (due(dt) && element.offsetParent !== null) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
