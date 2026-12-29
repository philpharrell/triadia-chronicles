import type { GameController, PointerInfo } from '../core/contracts';
import { createThrottle, el, setHidden, setText, type HudPart } from './dom';
import { describeHover } from './hoverContent';
import { HOTKEYS, isMac, keyCaps, type HudAction } from './hotkeys';
import { placeAtControl, placeAtPointer, type Size } from './placement';

/** Erste Wartezeit. Solange gerade ein Tooltip zu sehen war, erscheint der nächste sofort. */
const DELAY = 0.25;
const WARM = 0.35;
const POINTER_GAP = 18;
const CONTROL_GAP = 8;

type Source =
  | { kind: 'world'; key: string; info: PointerInfo }
  | { kind: 'control'; key: string; node: HTMLElement };

export interface Tooltips extends HudPart {
  hide(): void;
}

export function createKeyCaps(action: HudAction): HTMLElement {
  const caps = el('span', 'hud-keys');
  caps.append(...keyCaps(action, isMac()).map((cap) => el('kbd', '', cap)));
  return caps;
}

const targetKey = ({ target }: PointerInfo): string =>
  target.kind === 'tile' ? `tile:${target.x}:${target.y}` : `${target.kind}:${target.id}`;

/** Ein gemeinsamer Tooltip für die Welt unter dem Zeiger und für die Knöpfe des HUD. */
export function createTooltips(root: HTMLElement, game: GameController, isBlocked: () => boolean): Tooltips {
  const element = el('div', 'hud-tip');
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;
  const title = el('strong');
  const keys = el('span', 'hud-tip-keys');
  const head = el('div', 'hud-tip-head');
  head.append(title, keys);
  const facts = el('div', 'hud-tip-facts');
  const action = el('div', 'hud-tip-action');
  element.append(head, facts, action);

  let shown: Source | null = null;
  let pending: Source | null = null;
  let wait = 0;
  let sinceShown = Infinity;
  let content = '';
  let size: Size = { width: 0, height: 0 };
  let moved = false;

  const hide = (): void => {
    pending = null;
    if (!shown) return;
    shown = null;
    sinceShown = 0;
    setHidden(element, true);
  };

  const place = (source: Source): void => {
    const view = { width: window.innerWidth, height: window.innerHeight };
    const spot = source.kind === 'world'
      ? placeAtPointer(source.info, size, view, POINTER_GAP)
      : placeAtControl(source.node.getBoundingClientRect(), size, view, CONTROL_GAP);
    element.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`;
  };

  let patrolling = false;
  /** Füllt den Tooltip und misst nur neu, wenn sich der Text geändert hat. False: es gibt nichts zu zeigen. */
  const fill = (source: Source): boolean => {
    let next: { title: string; facts: readonly string[]; action: string | null; key: HudAction | null };
    if (source.kind === 'world') {
      const text = describeHover(game.state, game.selection, source.info.target, patrolling);
      if (!text) return false;
      next = { ...text, key: null };
    } else {
      const { tip = '', tipFacts = '', tipHint = '', tipAction, tipNote } = source.node.dataset;
      if (!tip || !source.node.isConnected) return false;
      const note = tipNote as HudAction | undefined;
      next = {
        title: tip, facts: tipFacts.split('\n').filter(Boolean), key: (tipAction as HudAction | undefined) ?? null,
        action: note ? `${keyCaps(note, isMac()).join(' ')}: ${HOTKEYS[note].label}` : tipHint || null,
      };
    }
    const signature = JSON.stringify(next);
    if (signature === content) return true;
    content = signature;
    setText(title, next.title);
    keys.replaceChildren(...(next.key ? [createKeyCaps(next.key)] : []));
    facts.replaceChildren(...next.facts.map((fact) => el('div', '', fact)));
    setText(action, next.action ?? '');
    setHidden(facts, next.facts.length === 0);
    setHidden(action, !next.action);
    setHidden(element, false);
    size = { width: element.offsetWidth, height: element.offsetHeight };
    moved = true;
    return true;
  };

  const show = (source: Source): void => {
    pending = null;
    if (!fill(source)) {
      hide();
      return;
    }
    shown = source;
    setHidden(element, false);
    place(source);
    moved = false;
  };

  /** `rest`: erst zeigen, wenn der Zeiger wirklich verweilt. */
  const request = (source: Source, rest: boolean): void => {
    if (shown?.key === source.key && shown.kind === source.kind) {
      shown = source;
      moved = true;
      return;
    }
    if (pending?.key === source.key) {
      pending = source;
      return;
    }
    if (!rest && (shown || sinceShown < WARM)) {
      show(source);
      return;
    }
    if (shown) hide();
    pending = source;
    wait = DELAY;
  };

  const overControl = (event: Event): HTMLElement | null =>
    event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tip]') : null;
  const controls = new Map<HTMLElement, string>();
  const requestControl = (node: HTMLElement): void => {
    let key = controls.get(node);
    if (!key) {
      if (controls.size > 200) controls.clear();
      key = `control:${controls.size}`;
      controls.set(node, key);
    }
    request({ kind: 'control', key, node }, false);
  };
  const leaveControls = (): void => {
    if (shown?.kind === 'control' || pending?.kind === 'control') hide();
  };

  const abort = new AbortController();
  const { signal } = abort;
  root.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const node = overControl(event);
    if (node && !isBlocked()) requestControl(node);
    else hide();
  }, { signal });
  root.addEventListener('pointerout', (event) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !root.contains(next)) leaveControls();
  }, { signal });
  root.addEventListener('pointerdown', hide, { signal });
  root.addEventListener('focusin', (event) => {
    const node = overControl(event);
    if (node?.matches(':focus-visible') && !isBlocked()) requestControl(node);
  }, { signal });
  root.addEventListener('focusout', leaveControls, { signal });

  const offs = [
    game.on('hoverChanged', ({ info }) => {
      // Im Baumodus erklärt die Hinweiszeile den Platz, ein Tooltip würde die Vorschau verdecken.
      if (!info || game.placement || isBlocked()) {
        if (shown?.kind !== 'control' && pending?.kind !== 'control') hide();
        return;
      }
      // Über freiem Boden wäre ein ständig mitlaufender Tooltip nur Unruhe.
      request({ kind: 'world', key: targetKey(info), info }, info.target.kind === 'tile');
    }),
    game.on('selectionChanged', () => { if (shown?.kind === 'world' && !fill(shown)) hide(); }),
    game.on('stateReplaced', hide),
    game.on('patrolChanged', ({ active }) => { patrolling = active; }),
  ];

  const refreshDue = createThrottle(0.2);
  return {
    element,
    hide,
    update(dt) {
      if (!shown) sinceShown += dt;
      if (pending) {
        wait -= dt;
        if (wait <= 0) show(pending);
      }
      if (!shown) return;
      if (refreshDue(dt) && !fill(shown)) {
        hide();
        return;
      }
      if (moved) place(shown);
      moved = false;
    },
    destroy() {
      abort.abort();
      for (const off of offs) off();
    },
  };
}
