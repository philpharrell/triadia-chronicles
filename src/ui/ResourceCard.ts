import type { GameController } from '../core/contracts';
import { activeView } from './cityView';
import { createBar, createThrottle, el, iconButton, setAttr, setHidden, setText, textButton, type HudPart } from './dom';
import type { ResourceId } from './economyContent';
import { icon, type IconName } from './icons';
import type { Lead, Navigate } from './leads';
import { describeResourceCard, type CardJump, type CardSource } from './resourceContent';
import { createRowList } from './RowList';
import { StockTrend } from './stockTrend';

export interface ResourceCardHooks { close(): void; navigate: Navigate }

export interface ResourceCard extends HudPart {
  /** Zuletzt gezeigter Eintrag. */
  readonly current: ResourceId;
  /** Füllt die Karte und stellt sie unter den Eintrag der Ressourcenleiste. */
  show(id: ResourceId, entry: HTMLElement): void;
}

const JUMPS: Readonly<Record<CardJump, { icon: IconName; label: string; lead: Lead }>> = {
  // Das Lager steht im Menü des Rathauses.
  storage: { icon: 'warehouse', label: 'Zum Lager', lead: { to: 'hall' } },
  hall: { icon: 'home', label: 'Zum Rathaus', lead: { to: 'hall' } },
  school: { icon: 'school', label: 'Zur Schule', lead: { to: 'school' } },
  build: { icon: 'hammer', label: 'Bauen', lead: { to: 'build' } },
  overview: { icon: 'mood', label: 'Stadtübersicht', lead: { to: 'overview' } },
  research: { icon: 'flask', label: 'Forschung', lead: { to: 'research' } },
};

/** Schreibt eine wechselnde Zahl von Textzeilen in dieselben Knoten. */
function createSteps(): { element: HTMLElement; show(steps: readonly string[]): void } {
  const element = el('ul', 'hud-steps');
  return {
    element,
    show(steps) {
      while (element.children.length < steps.length) element.append(el('li'));
      [...element.children].forEach((node, index) => {
        if (!(node instanceof HTMLElement)) return;
        setText(node, steps[index] ?? '');
        setHidden(node, index >= steps.length);
      });
    },
  };
}

function createSources(): { element: HTMLElement; show(sources: readonly CardSource[]): void } {
  const element = el('ul', 'hud-card-sources');
  const lines: { element: HTMLElement; name: HTMLElement; now: HTMLElement; text: HTMLElement }[] = [];
  return {
    element,
    show(sources) {
      while (lines.length < sources.length) {
        const line = { element: el('li'), name: el('strong'), now: el('span', 'hud-card-now'), text: el('small') };
        line.element.append(line.name, line.now, line.text);
        element.append(line.element);
        lines.push(line);
      }
      lines.forEach((line, index) => {
        const source = sources[index];
        setHidden(line.element, !source);
        if (!source) return;
        setText(line.name, source.name);
        setText(line.now, source.now);
        setText(line.text, source.text);
      });
    },
  };
}

/** Erklärt einen Vorrat in einfachen Worten: wie viel, woher, wofür und was hilft, wenn er knapp wird. */
export function createResourceCard(game: GameController, { close, navigate }: ResourceCardHooks): ResourceCard {
  const element = el('section', 'hud-card hud-panel hud-explain');
  element.id = 'hud-panel-resource';
  const crest = el('span', 'hud-crest');
  const title = el('h2', 'hud-title');
  const amount = el('p', 'hud-explain-amount');
  const heading = el('div', 'hud-inspector-heading');
  heading.append(title, amount);
  const header = el('header', 'hud-panel-header');
  header.append(crest, heading, iconButton('close', 'Karte schließen', close, 'cancel'));

  const bar = createBar();
  const verdict = el('p', 'hud-explain-verdict');
  const rows = createRowList(game);
  const sources = createSources();
  const uses = el('p');
  const adviceTitle = el('h3', 'hud-heading');
  const steps = createSteps();
  const advice = el('div', 'hud-advice');
  advice.append(adviceTitle, steps.element);

  const jumps = (Object.keys(JUMPS) as CardJump[]).map((id) => ({
    id, button: textButton(JUMPS[id].icon, JUMPS[id].label, 'hud-quiet', () => navigate(JUMPS[id].lead)),
  }));
  const actions = el('div', 'hud-explain-actions');
  actions.append(...jumps.map(({ button }) => button));

  const body = el('div', 'hud-explain-body');
  body.append(
    bar.element, verdict, rows.element,
    el('h3', 'hud-heading', 'Woher kommt das?'), sources.element,
    el('h3', 'hud-heading', 'Wofür brauche ich das?'), uses,
    advice, actions,
  );
  element.append(header, body);

  const trend = new StockTrend();
  let current: ResourceId = 'food';
  let shownIcon = '';
  const refresh = (): void => {
    const model = describeResourceCard(activeView(game), current, (good) => trend.perMinute(good));
    if (shownIcon !== model.icon) {
      shownIcon = model.icon;
      crest.replaceChildren(icon(model.icon));
    }
    setAttr(element, 'data-level', model.level);
    setAttr(element, 'aria-label', `${model.title}: Erklärung`);
    setText(title, model.title);
    setText(amount, model.amount);
    setHidden(bar.element, model.fill === null);
    bar.set(model.fill ?? 0);
    setText(verdict, model.verdict);
    rows.show(model.rows);
    sources.show(model.sources);
    setText(uses, model.uses);
    setText(adviceTitle, model.advice.urgent ? 'Das hilft jetzt' : 'Wenn du mehr brauchst');
    advice.classList.toggle('is-urgent', model.advice.urgent);
    steps.show(model.advice.steps);
    for (const { id, button } of jumps) setHidden(button, !model.jumps.includes(id));
  };
  refresh();

  const due = createThrottle(0.25);
  const restart = (): void => {
    trend.clear();
    refresh();
  };
  const offs = [
    game.on('nationChanged', refresh),
    game.on('stateReplaced', restart),
    game.on('cityChanged', restart),
  ];
  return {
    element,
    get current() { return current; },
    show(id, entry) {
      current = id;
      const { left, width } = entry.getBoundingClientRect();
      element.style.setProperty('--anchor', `${Math.round(left + width / 2)}px`);
      element.scrollTop = 0;
      refresh();
    },
    update(dt) {
      if (!due(dt)) return;
      trend.sample(game.state.clock, game.city.storage);
      if (element.offsetParent !== null) refresh();
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
