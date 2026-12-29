import type { GameController, PointerInfo } from '../core/contracts';
import { isMarked } from '../core/clearing';
import { foreignRealm } from '../core/orders';
import { buildingById } from '../core/realm';
import { nearestCitizen, targetPosition } from '../core/selection';
import { torusDistance } from '../core/torus';
import { isPausable } from './buildingContent';
import { activeView, viewOfBuilding } from './cityView';
import { clearableNode, toggleClearing } from './ClearingAction';
import { clearLabel } from './clearingContent';
import { el, type HudPart } from './dom';
import type { Feedback } from './Feedback';
import { functionLink } from './functionContent';
import { describeCommand, describeHover, isTaught } from './hoverContent';
import type { HudAction } from './hotkeys';
import { icon, type IconName } from './icons';
import type { Navigate } from './leads';
import { REFUSALS } from './messages';
import { placeAtPointer } from './placement';
import { createKeyCaps } from './Tooltip';

/** Ab dieser Kamerabewegung in Kacheln passt das Menü nicht mehr zu seinem Ort. */
const CAMERA_TOLERANCE = 0.25;
const ZOOM_TOLERANCE = 0.02;

interface Entry { icon: IconName; label: string; key?: HudAction | undefined; run(): void }

export interface ContextMenuHooks { onOpen(): void; openBuildMenu(): void; navigate: Navigate }

export interface ContextMenu extends HudPart {
  readonly isOpen: boolean;
  /** True, wenn ein Menü offen war. */
  close(): boolean;
}

export function createContextMenu(game: GameController, feedback: Feedback, hooks: ContextMenuHooks): ContextMenu {
  const element = el('div', 'hud-card hud-menu');
  element.setAttribute('role', 'menu');
  element.hidden = true;
  let opened: { x: number; y: number; zoom: number } | null = null;
  let returnTo: HTMLElement | null = null;

  const close = (): boolean => {
    if (!opened) return false;
    opened = null;
    const hadFocus = element.contains(document.activeElement);
    element.hidden = true;
    element.replaceChildren();
    if (hadFocus && returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    returnTo = null;
    return true;
  };

  /** Der nächste Bürger und was er dort täte, null wenn ein Befehl nichts bewirkt. */
  const sendNearest = (target: PointerInfo['target']): string | null => {
    const { state } = game;
    if (foreignRealm(state, target) !== null) return null;
    const at = target.kind === 'citizen' || target.kind === 'unit' || target.kind === 'criminal' ? null : targetPosition(state, target);
    const nearest = at && nearestCitizen(state, at);
    const citizen = state.citizens.find(({ id }) => id === nearest);
    const effect = citizen && !isTaught(state, citizen.id) && describeCommand(state, target, [citizen]);
    if (!effect) return null;
    return effect === 'hierher gehen' ? 'Nächsten Bürger hierher schicken' : `Nächsten Bürger schicken: ${effect}`;
  };

  const entriesFor = ({ target, at, x, y }: PointerInfo): Entry[] => {
    const isBuilding = target.kind === 'building' && foreignRealm(game.state, target) === null;
    const entries: Entry[] = [
      { icon: target.kind, label: isBuilding ? 'Gebäudemenü öffnen' : 'Auswählen', run: () => game.select(target) },
    ];
    const building = isBuilding ? buildingById(game.state, target.id) : null;
    const link = building && functionLink(viewOfBuilding(game.state, building.id) ?? activeView(game), building);
    if (building && link) {
      entries.push({
        icon: link.icon, label: link.label, key: link.action ?? undefined,
        run() {
          game.select(target);
          hooks.navigate(link.lead);
        },
      });
    }
    if (building && isPausable(building)) {
      const { id, paused } = building;
      entries.push({
        icon: paused ? 'play' : 'pause',
        label: paused ? 'Fortsetzen' : 'Pausieren',
        run() {
          const result = game.setPaused(id, !paused);
          if (!result.ok) feedback.atPointer({ x, y }, REFUSALS[result.reason]);
        },
      });
    }
    const node = target.kind === 'node' ? clearableNode(game, target.id) : null;
    if (node) {
      const marked = isMarked(game.state, game.realm, node.id);
      entries.push({
        icon: marked ? 'close' : node.good === 'wood' ? 'fell' : 'quarry',
        label: clearLabel(node, marked),
        run() {
          const { ok, text } = toggleClearing(game, node);
          if (text) feedback.atPointer({ x, y }, text, ok ? 'info' : 'warn');
        },
      });
    }
    if (target.kind === 'tile') entries.push({ icon: 'hammer', label: 'Baumenü öffnen', run: hooks.openBuildMenu });
    entries.push({ icon: 'target', label: 'Kamera hier zentrieren', run: () => game.camera.focus(at) });
    const send = sendNearest(target);
    if (send) entries.push({ icon: 'citizen', label: send, run: () => game.command(target) });
    return entries;
  };

  const open = (info: PointerInfo): void => {
    close();
    hooks.onOpen();
    const heading = describeHover(game.state, null, info.target)?.title ?? 'Hier';
    element.setAttribute('aria-label', heading);
    const caption = el('div', 'hud-menu-title', heading);
    caption.setAttribute('role', 'presentation');
    const items = entriesFor(info).map((entry) => {
      const item = el('button', 'hud-menu-item');
      item.type = 'button';
      item.tabIndex = -1;
      item.setAttribute('role', 'menuitem');
      item.append(icon(entry.icon), el('span', '', entry.label));
      if (entry.key) item.append(createKeyCaps(entry.key));
      item.addEventListener('click', () => {
        close();
        entry.run();
      });
      // Wie in Menüs üblich folgt die Markierung dem Zeiger.
      item.addEventListener('pointerenter', () => item.focus({ preventScroll: true }));
      return item;
    });
    element.replaceChildren(caption, ...items);
    element.hidden = false;
    const size = { width: element.offsetWidth, height: element.offsetHeight };
    const spot = placeAtPointer(info, size, { width: window.innerWidth, height: window.innerHeight }, 2);
    element.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`;
    const { center, zoom } = game.camera;
    opened = { x: center.x, y: center.y, zoom };
    const before = document.activeElement;
    returnTo = before instanceof HTMLElement && before !== document.body ? before : null;
    items[0]?.focus({ preventScroll: true });
  };

  element.addEventListener('keydown', (event) => {
    const items = [...element.querySelectorAll<HTMLElement>('.hud-menu-item')];
    const index = items.findIndex((item) => item === document.activeElement);
    const go = (next: number): void => items[(next + items.length) % items.length]?.focus();
    switch (event.key) {
      case 'ArrowDown': go(index + 1); break;
      case 'ArrowUp': go(index === -1 ? -1 : index - 1); break;
      case 'Home': go(0); break;
      case 'End': go(-1); break;
      case 'Tab': close(); break;
      default: return;
    }
    // Pfeiltasten gehören hier dem Menü, nicht der Kamera.
    event.preventDefault();
    event.stopPropagation();
  });

  const abort = new AbortController();
  const { signal } = abort;
  window.addEventListener('pointerdown', (event) => {
    if (opened && !(event.target instanceof Node && element.contains(event.target))) close();
  }, { signal, capture: true });
  window.addEventListener('resize', close, { signal });
  window.addEventListener('blur', close, { signal });

  const offs = [
    game.on('contextRequested', ({ info }) => open(info)),
    game.on('stateReplaced', close),
    game.on('selectionChanged', close),
    game.on('placementChanged', close),
  ];

  return {
    element,
    get isOpen() { return opened !== null; },
    close,
    update() {
      if (!opened) return;
      const { center, zoom } = game.camera;
      const drifted = torusDistance(game.state.map, center, opened) > CAMERA_TOLERANCE;
      if (drifted || Math.abs(zoom / opened.zoom - 1) > ZOOM_TOLERANCE) close();
    },
    destroy() {
      abort.abort();
      for (const off of offs) off();
    },
  };
}
