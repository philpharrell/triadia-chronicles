import type { GameController } from '../core/contracts';
import { el, iconButton, setAttr, setLabel, setPressed } from './dom';
import type { HudAction } from './hotkeys';
import type { NoticeTicker } from './NoticeTicker';

/** Klappbare Bereiche. Auf dem Desktop sind Karte und Baustil immer offen. */
export type PanelId = 'map' | 'nation' | 'help';

const CONFIRM_SECONDS = 4;
const ZOOM_STEP = 1.3;

export interface Toolbar {
  readonly dock: HTMLElement;
  readonly zoom: HTMLElement;
  showPanel(open: PanelId | null): void;
  update(dt: number): void;
  destroy(): void;
}

export function createToolbar(
  game: GameController, ticker: NoticeTicker, togglePanel: (panel: PanelId) => void,
): Toolbar {
  const dock = el('div', 'hud-card hud-dock');
  dock.setAttribute('role', 'toolbar');
  dock.setAttribute('aria-label', 'Werkzeuge');
  const zoom = el('div', 'hud-card hud-zoom');
  zoom.setAttribute('role', 'group');
  zoom.setAttribute('aria-label', 'Zoom');

  const panelButton = (id: PanelId, name: 'map' | 'banner' | 'help', label: string, action?: HudAction): HTMLButtonElement => {
    const button = iconButton(name, label, () => togglePanel(id), action);
    button.setAttribute('aria-controls', `hud-panel-${id}`);
    button.setAttribute('aria-expanded', 'false');
    return button;
  };
  const panels = {
    map: panelButton('map', 'map', 'Übersichtskarte'),
    nation: panelButton('nation', 'banner', 'Baustil wählen'),
    help: panelButton('help', 'help', 'Steuerung', 'help'),
  };

  // Nur im kompakten Layout nötig, auf dem Desktop sind Karte und Baustil immer sichtbar.
  for (const button of [panels.map, panels.nation]) button.classList.add('hud-compact-only');

  const fog = iconButton('fog', 'Nebel des Krieges', () => game.setFogEnabled(!game.state.fog.enabled), 'fog');
  setPressed(fog, game.state.fog.enabled);
  const home = iconButton('home', 'Zum Dorf', () => game.camera.focus(game.state.settlement.center), 'village');

  let confirmLeft = 0;
  const armWorld = (seconds: number): void => {
    confirmLeft = seconds;
    const armed = seconds > 0;
    world.classList.toggle('is-armed', armed);
    setLabel(world, armed ? 'Neue Welt: zum Bestätigen noch einmal drücken' : 'Neue Welt');
  };
  const world = iconButton('world', 'Neue Welt', () => {
    if (confirmLeft > 0) {
      armWorld(0);
      game.newWorld();
      return;
    }
    armWorld(CONFIRM_SECONDS);
    ticker.push({ text: 'Noch einmal drücken: Die neue Welt ersetzt diese hier.', at: null, tone: 'warn' });
  });

  dock.append(panels.map, panels.nation, home, fog, world, panels.help);
  zoom.append(
    iconButton('plus', 'Vergrößern', () => game.camera.zoomBy(ZOOM_STEP)),
    iconButton('minus', 'Verkleinern', () => game.camera.zoomBy(1 / ZOOM_STEP)),
  );

  const offs = [
    game.on('fogChanged', ({ enabled }) => setPressed(fog, enabled)),
    game.on('stateReplaced', ({ state }) => setPressed(fog, state.fog.enabled)),
  ];
  return {
    dock,
    zoom,
    showPanel(open) {
      for (const id of ['map', 'nation', 'help'] as const) setAttr(panels[id], 'aria-expanded', String(id === open));
    },
    update(dt) {
      if (confirmLeft <= 0) return;
      const left = confirmLeft - dt;
      if (left <= 0) armWorld(0);
      else confirmLeft = left;
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
