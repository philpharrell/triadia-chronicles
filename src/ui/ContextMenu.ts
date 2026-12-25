import type { GameController, PointerInfo } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { el, type HudPart } from './dom';
import { describeCommand, describeHover } from './hoverContent';
import { icon, type IconName } from './icons';
import { placeAtPointer } from './placement';

/** Ab dieser Kamerabewegung in Kacheln passt das Menü nicht mehr zu seinem Ort. */
const CAMERA_TOLERANCE = 0.25;
const ZOOM_TOLERANCE = 0.02;

interface Entry { icon: IconName; label: string; run(): void }

export interface ContextMenu extends HudPart {
  readonly isOpen: boolean;
  /** True, wenn ein Menü offen war. */
  close(): boolean;
}

export function createContextMenu(game: GameController, onOpen: () => void): ContextMenu {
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

  const entriesFor = ({ target, at }: PointerInfo): Entry[] => {
    const entries: Entry[] = [
      { icon: 'tile', label: 'Auswählen', run: () => game.select(target) },
      { icon: 'target', label: 'Kamera hier zentrieren', run: () => game.camera.focus(at) },
    ];
    // Der nächste Bürger zu einem Bürger wäre er selbst.
    const effect = target.kind === 'citizen' ? null : describeCommand(game.state, target);
    if (effect && game.state.citizens.length > 0) {
      const label = effect === 'hierher gehen' ? 'Nächsten Bürger hierher schicken' : `Nächsten Bürger schicken: ${effect}`;
      entries.push({ icon: 'citizen', label, run: () => game.command(target) });
    }
    return entries;
  };

  const open = (info: PointerInfo): void => {
    close();
    onOpen();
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
