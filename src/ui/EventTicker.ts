import type { GameController } from '../core/contracts';
import { createThrottle, el, iconButton, setHidden, setText, setTip, type HudPart } from './dom';
import { formatClock } from './format';
import { icon } from './icons';
import { describeEvent } from './messages';
import { TickerLog, type TickerEntry } from './tickerLog';

export interface EventTicker extends HudPart {
  /** Chronik der letzten Meldungen, als eigener Bereich. */
  readonly history: HTMLElement;
}

/** Hält die Knöpfe einer Liste passend zu den Einträgen, ohne unveränderte neu zu bauen. */
function createEntryList(host: HTMLElement, game: GameController, className: string, onUse: (entry: TickerEntry) => void): {
  show(entries: readonly TickerEntry[]): void;
} {
  const nodes = new Map<number, { button: HTMLButtonElement; show(): void }>();
  const create = (entry: TickerEntry): { button: HTMLButtonElement; show(): void } => {
    const button = el('button', `${className} is-${entry.tone}`);
    button.type = 'button';
    button.dataset.entry = String(entry.id);
    const detail = el('small');
    const count = el('span', 'hud-count');
    const text = el('span', 'hud-notice-text');
    // Die Tonart steht auch in Worten da, für alle ohne Farbe und Symbol.
    if (entry.tone === 'warn') text.append(el('span', 'hud-spoken', 'Warnung: '));
    text.append(el('strong', '', entry.text), detail);
    const time = el('time');
    button.append(icon(entry.tone === 'warn' ? 'warn' : 'info'), text, count, time);
    button.addEventListener('click', () => {
      if (entry.at) game.camera.focus(entry.at);
      onUse(entry);
      const { opens, at } = entry;
      const building = game.state.settlement.buildings.find(({ type, door }) => (
        type === opens && door.x === at?.x && door.y === at.y
      ));
      if (building) game.select({ kind: 'building', id: building.id });
    });
    return {
      button,
      show() {
        setText(detail, entry.detail);
        setHidden(detail, entry.detail === '');
        setText(count, `${entry.count}×`);
        setHidden(count, entry.count < 2);
        setText(time, formatClock(entry.clock));
        setTip(button, entry.opens ? 'Hinspringen und Gebäudemenü öffnen' : entry.at ? 'Zum Ort springen' : className === 'hud-notice' ? 'Meldung schließen' : 'Ohne festen Ort');
      },
    };
  };
  return {
    show(entries) {
      for (const [id, { button }] of nodes) {
        if (entries.some((entry) => entry.id === id)) continue;
        button.remove();
        nodes.delete(id);
      }
      entries.forEach((entry, index) => {
        const node = nodes.get(entry.id) ?? create(entry);
        nodes.set(entry.id, node);
        node.show();
        if (host.children[index] !== node.button) host.insertBefore(node.button, host.children[index] ?? null);
      });
    },
  };
}

/** Meldungen am Rand: ein Klick springt zum Ort, Wiederholungen werden gezählt statt gestapelt. */
export function createEventTicker(root: HTMLElement, game: GameController, onClose: () => void): EventTicker {
  const element = el('div', 'hud-notices');
  element.setAttribute('role', 'log');
  element.setAttribute('aria-label', 'Meldungen');
  const history = el('section', 'hud-card hud-panel hud-log');
  history.id = 'hud-panel-log';
  history.setAttribute('aria-label', 'Chronik');
  const header = el('header', 'hud-panel-header');
  header.append(el('h2', 'hud-title', 'Chronik'), iconButton('close', 'Chronik schließen', onClose, 'cancel'));
  const list = el('div', 'hud-log-list');
  const empty = el('p', 'hud-hint', 'Noch ist nichts passiert.');
  history.append(header, empty, list);

  const log = new TickerLog();
  const notices = createEntryList(element, game, 'hud-notice', ({ id }) => {
    log.dismiss(id);
    render();
  });
  const past = createEntryList(list, game, 'hud-log-entry', () => undefined);
  let shown = -1;
  const render = (): void => {
    if (shown === log.revision) return;
    shown = log.revision;
    notices.show(log.visible);
    past.show(log.history);
    setHidden(empty, log.history.length > 0);
  };

  const held = (): number | null => {
    const node = element.querySelector<HTMLElement>('[data-entry]:is(:hover, :focus-visible)');
    return node ? Number(node.dataset.entry) : null;
  };
  const now = (): number => game.state.clock.seconds;
  const offs = [
    game.on('simEvent', ({ event }) => log.push(describeEvent(event, game.state.settlement.nation), event.at, now())),
    game.on('notice', ({ text, at, tone }) => log.push({ text, detail: '', tone }, at, now())),
    game.on('stateReplaced', () => log.clear()),
  ];
  const due = createThrottle(0.1);
  return {
    element,
    history,
    update(dt) {
      // Die Hilfe blendet Meldungen aus. Keine soll dabei ungesehen ablaufen.
      if (root.dataset.panel !== 'help') log.tick(dt, held());
      if (due(dt)) render();
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
