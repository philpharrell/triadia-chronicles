import type { GameController, TechId } from '../core/contracts';
import { TECH_IDS } from '../core/contracts';
import { MAX_RESEARCH_BUDGET } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { activeView } from './cityView';
import {
  createBar, createThrottle, el, iconButton, setAttr, setHidden, setText, setTip, setTipFacts, textButton, type HudPart,
} from './dom';
import type { Feedback } from './Feedback';
import { icon, type IconName } from './icons';
import type { Lead, Navigate } from './leads';
import { createLines } from './lines';
import { describeBudget, MONEY_TITLE } from './moneyContent';
import {
  describeResearch, describeResearchQueue, describeTech, missingBefore, type ResearchQueueEntry, type TechStatus,
} from './techContent';

export interface ResearchPanel extends HudPart {
  /** Zeigt auf eine Technologie, ohne Angabe auf den ersten Regler. */
  focus(tech?: TechId): void;
  refresh(): void;
}

/** So lange bleibt die Technologie markiert, zu der ein Hinweis geführt hat. */
const CALL_SECONDS = 4;
const BADGES: Readonly<Partial<Record<TechStatus, IconName>>> = { known: 'check', running: 'flask', locked: 'lock' };
const LEGEND: readonly [TechStatus, string][] = [
  ['known', 'erforscht'], ['running', 'läuft'], ['queued', 'eingeplant'], ['available', 'möglich'], ['locked', 'braucht andere'],
];
const TIERS = [1, 2, 3, 4, 5] as const;

/** Alle Technologien auf einen Blick, dazu Budget und Warteschlange. */
export function createResearchPanel(
  game: GameController, feedback: Feedback, navigate: Navigate, onClose: () => void,
): ResearchPanel {
  const element = el('section', 'hud-card hud-panel hud-research');
  element.id = 'hud-panel-research';
  element.setAttribute('aria-label', 'Forschung');

  const status = el('strong');
  const help = el('span');
  const report = el('p', 'hud-research-report');
  report.setAttribute('role', 'status');
  report.append(icon('warn'), status, ' ', help);
  let lead: Lead | null = null;
  const action = textButton('target', '', 'hud-wide hud-research-action', () => { if (lead) navigate(lead); });
  const actionText = action.querySelector('span') ?? action;
  const header = el('header', 'hud-panel-header');
  header.append(el('h2', 'hud-title', 'Forschung'), report, action, iconButton('close', 'Forschung schließen', onClose, 'cancel'));

  const amount = el('b');
  const share = el('span', 'hud-share');
  share.append(el('span', '', MONEY_TITLE), amount);
  const slider = el('input', 'hud-slider');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(MAX_RESEARCH_BUDGET);
  slider.step = '1';
  slider.setAttribute('aria-label', 'Gold für die Forschung je Spielminute');
  slider.addEventListener('input', () => {
    game.setResearchBudget(Number(slider.value));
    refresh();
  });
  const step = (name: IconName, label: string, by: number): HTMLButtonElement => iconButton(name, label, () => {
    game.setResearchBudget(Math.min(MAX_RESEARCH_BUDGET, Math.max(0, game.realm.finance.researchBudget + by)));
    refresh();
  });
  // Den genauen Betrag trifft man mit dem Regler schlecht.
  const dial = el('div', 'hud-dial');
  dial.append(step('minus', 'Weniger Gold', -1), slider, step('plus', 'Mehr Gold', 1));
  const effect = el('p', 'hud-hint');
  let suggested = 0;
  const suggestion = el('button', 'hud-chip');
  suggestion.type = 'button';
  suggestion.addEventListener('click', () => {
    game.setResearchBudget(suggested);
    refresh();
  });
  const budget = el('section', 'hud-part hud-part-budget');
  budget.append(el('h3', 'hud-heading', 'Budget'), share, dial, effect, suggestion);

  const createEntry = (): { element: HTMLElement; show(entry: ResearchQueueEntry): void } => {
    let id: TechId | null = null;
    const line = el('li');
    const name = el('span', 'hud-research-name');
    const state = el('small');
    const bar = createBar();
    const first = iconButton('up', 'Zuerst erforschen', () => {
      if (id && feedback.accept(game.research(id, true), first)) refresh();
    });
    const remove = iconButton('close', 'Aus der Warteschlange nehmen', () => {
      if (id && feedback.accept(game.cancelResearch(id), remove)) refresh();
    });
    line.append(name, first, remove, state, bar.element);
    return {
      element: line,
      show(entry) {
        ({ id } = entry);
        setText(name, entry.name);
        setText(state, entry.state);
        setHidden(first, game.realm.research.queue[0] === entry.id);
        bar.set(entry.progress);
      },
    };
  };
  const queue = createLines('ol', 'hud-research-queue', createEntry);
  const empty = el('p', 'hud-hint', 'Klicke an, was du haben möchtest. Alles, was dafür nötig ist, wird mit eingeplant.');
  const waiting = el('section', 'hud-part hud-part-waiting');
  waiting.append(el('h3', 'hud-heading', 'Warteschlange'), empty, queue.element);
  const side = el('div', 'hud-research-side');
  side.append(budget, waiting);

  let called: TechId | null = null;
  let calledFor = 0;
  const createTech = (id: TechId): { id: TechId; button: HTMLButtonElement; show(): void } => {
    const button = el('button', 'hud-tech');
    button.type = 'button';
    const badge = el('span', 'hud-tech-badge');
    const name = el('strong', '', TECHNOLOGIES[id].name);
    const brings = el('small');
    const bar = createBar();
    button.append(badge, name, brings, bar.element);
    button.addEventListener('click', () => {
      const isPlanned = game.realm.research.queue.includes(id);
      if (feedback.accept(isPlanned ? game.cancelResearch(id) : game.research(id), button)) refresh();
    });
    let shownBadge = '';
    return {
      id, button,
      show() {
        const card = describeTech(game.realm, id);
        const symbol = BADGES[card.status];
        const mark = symbol ?? String(card.position ?? '');
        if (mark !== shownBadge) {
          shownBadge = mark;
          badge.replaceChildren(symbol ? icon(symbol) : mark);
        }
        setAttr(button, 'data-status', card.status);
        setText(brings, card.brings);
        setHidden(bar.element, card.status === 'known' || card.progress <= 0);
        bar.set(card.progress);
        button.classList.toggle('is-called', called === id);
        setTip(button, card.name);
        setTipFacts(button, card.facts, card.hint);
        setAttr(button, 'aria-label', `${card.name}. ${card.facts.join('. ')}`);
      },
    };
  };
  const techs = TECH_IDS.map(createTech);
  const tree = el('div', 'hud-tree');
  tree.append(...TIERS.map((tier) => {
    const column = el('div', 'hud-tier');
    column.append(el('h3', 'hud-tier-title', `Stufe ${tier}`));
    column.append(...techs.filter(({ id }) => TECHNOLOGIES[id].tier === tier).map(({ button }) => button));
    return column;
  }));
  /** Hebt hervor, was vor der Technologie unter dem Zeiger noch nötig ist. */
  let hovered: TechId | null = null;
  const markNeeds = (): void => {
    const needs = hovered ? missingBefore(game.realm, hovered) : [];
    for (const { id, button } of techs) button.classList.toggle('is-needed', needs.includes(id));
  };
  const showNeeds = (target: EventTarget | null): void => {
    const node = target instanceof Element ? target.closest('.hud-tech') : null;
    hovered = techs.find(({ button }) => button === node)?.id ?? null;
    markNeeds();
  };
  tree.addEventListener('pointerover', ({ target }) => showNeeds(target));
  tree.addEventListener('pointerleave', () => showNeeds(null));
  tree.addEventListener('focusin', ({ target }) => showNeeds(target));

  const legend = el('p', 'hud-legend');
  legend.append(...LEGEND.map(([state, text]) => {
    const entry = el('span', '', text);
    entry.dataset.status = state;
    const badge = el('span', 'hud-tech-badge');
    const symbol = BADGES[state];
    badge.append(symbol ? icon(symbol) : state === 'queued' ? '1' : '');
    entry.prepend(badge);
    return entry;
  }));
  const main = el('div', 'hud-research-main');
  main.append(tree, legend);
  const body = el('div', 'hud-research-body');
  body.append(side, main);
  element.append(header, body);

  function refresh(): void {
    const { realm } = game;
    const model = describeResearch(activeView(game));
    ({ lead } = model.action ?? { lead: null });
    report.classList.toggle('is-warn', model.isHalted);
    setText(status, model.text);
    setText(help, model.help);
    setHidden(action, !model.action);
    setText(actionText, model.action?.label ?? '');
    const value = String(Math.round(realm.finance.researchBudget));
    if (slider.value !== value) slider.value = value;
    slider.style.setProperty('--fill', `${(realm.finance.researchBudget / MAX_RESEARCH_BUDGET) * 100}%`);
    setText(amount, value);
    const advice = describeBudget(realm);
    suggested = advice.suggestion ?? suggested;
    setText(effect, advice.text);
    setText(suggestion, `Auf ${suggested} stellen`);
    suggestion.classList.toggle('is-vacant', advice.suggestion === null);
    const entries = describeResearchQueue(realm);
    queue.show(entries);
    setHidden(empty, entries.length > 0);
    for (const tech of techs) tech.show();
    markNeeds();
  }
  refresh();

  const due = createThrottle(0.25);
  const offs = [
    game.on('researchChanged', refresh), game.on('stateReplaced', refresh),
  ];
  return {
    element,
    refresh,
    focus(tech) {
      called = tech ?? null;
      calledFor = CALL_SECONDS;
      refresh();
      const target = techs.find(({ id }) => id === tech)?.button;
      if (!target) {
        slider.focus({ preventScroll: true });
        return;
      }
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      target.focus({ preventScroll: true });
    },
    update(dt) {
      if (called && (calledFor -= dt) <= 0) called = null;
      if (due(dt) && element.offsetParent !== null) refresh();
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
