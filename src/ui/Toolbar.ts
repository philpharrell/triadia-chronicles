import type { GameController } from '../core/contracts';
import { confirmTwice } from './confirm';
import { el, iconButton, setAttr, setLabel, setPressed, textButton } from './dom';
import type { Feedback } from './Feedback';
import type { HudAction } from './hotkeys';
import type { IconName } from './icons';

/** Klappbare Bereiche. Die Karte ist nur im kompakten Layout klappbar. */
export type ToolPanelId = 'build' | 'map' | 'nation' | 'log' | 'settings' | 'help';
/** Die Karte zu einem Vorrat öffnet sich aus der Ressourcenleiste statt aus den Werkzeugen. */
export type PanelId = ToolPanelId | 'resource';

const ZOOM_STEP = 1.3;

export interface Toolbar {
  readonly dock: HTMLElement;
  readonly zoom: HTMLElement;
  showPanel(open: PanelId | null): void;
  update(dt: number): void;
  destroy(): void;
}

export function createToolbar(
  game: GameController, feedback: Feedback, togglePanel: (panel: ToolPanelId) => void,
): Toolbar {
  const dock = el('div', 'hud-card hud-dock');
  dock.setAttribute('role', 'toolbar');
  dock.setAttribute('aria-label', 'Werkzeuge');
  const zoom = el('div', 'hud-card hud-zoom');
  zoom.setAttribute('role', 'group');
  zoom.setAttribute('aria-label', 'Kamera');

  const controls = (button: HTMLButtonElement, id: ToolPanelId): HTMLButtonElement => {
    button.setAttribute('aria-controls', `hud-panel-${id}`);
    button.setAttribute('aria-expanded', 'false');
    return button;
  };
  const panelButton = (id: ToolPanelId, name: IconName, label: string, action?: HudAction): HTMLButtonElement =>
    controls(iconButton(name, label, () => togglePanel(id), action), id);

  const build = controls(textButton('hammer', 'Bauen', 'hud-build-button', () => togglePanel('build')), 'build');
  setLabel(build, 'Baumenü', 'build');
  const panels: Record<ToolPanelId, HTMLButtonElement> = {
    build,
    map: panelButton('map', 'map', 'Übersichtskarte'),
    nation: panelButton('nation', 'banner', 'Völker ansehen', 'nation'),
    log: panelButton('log', 'log', 'Chronik'),
    settings: panelButton('settings', 'gear', 'Einstellungen', 'settings'),
    help: panelButton('help', 'help', 'Steuerung', 'help'),
  };
  // Auf dem Desktop ist die Karte immer sichtbar.
  panels.map.classList.add('hud-compact-only');

  const fog = iconButton('fog', 'Nebel des Krieges', () => game.setFogEnabled(!game.state.fog.enabled), 'fog');
  setPressed(fog, game.state.fog.enabled);
  const home = iconButton('home', 'Zum Dorf', () => game.camera.focus(game.state.settlement.center), 'village');
  const world = iconButton('world', 'Neue Welt', () => undefined);
  const renewal = confirmTwice(world, (armed) => {
    setLabel(world, armed ? 'Neue Welt: zum Bestätigen noch einmal drücken' : 'Neue Welt');
    if (armed) feedback.atControl(world, 'Noch einmal drücken: Die neue Welt ersetzt diese hier.');
    else feedback.hide();
  }, () => game.newWorld());

  dock.append(panels.map, build, fog, panels.log, world, panels.nation, panels.settings, panels.help);
  zoom.append(
    iconButton('plus', 'Vergrößern', () => game.camera.zoomBy(ZOOM_STEP)),
    iconButton('minus', 'Verkleinern', () => game.camera.zoomBy(1 / ZOOM_STEP)),
    home,
  );

  const offs = [
    game.on('fogChanged', ({ enabled }) => setPressed(fog, enabled)),
    game.on('stateReplaced', ({ state }) => setPressed(fog, state.fog.enabled)),
  ];
  return {
    dock,
    zoom,
    showPanel(open) {
      for (const id of Object.keys(panels) as ToolPanelId[]) setAttr(panels[id], 'aria-expanded', String(id === open));
    },
    update: (dt) => renewal.update(dt),
    destroy: () => offs.forEach((off) => off()),
  };
}
