import type { GameController } from '../core/contracts';
import { activeView } from './cityView';
import { confirmTwice } from './confirm';
import { hasOpenOffer } from './diplomacyContent';
import { createThrottle, el, iconButton, setAttr, setLabel, setPressed, textButton } from './dom';
import type { Feedback } from './Feedback';
import type { HudAction } from './hotkeys';
import type { IconName } from './icons';
import { describeResearch } from './techContent';
import { createKeyCaps } from './Tooltip';

/** Klappbare Bereiche. Die Karte ist nur im kompakten Layout klappbar. */
export type ToolPanelId = 'build' | 'research' | 'overview' | 'neighbours' | 'map' | 'nation' | 'log' | 'settings' | 'help';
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
    research: panelButton('research', 'flask', 'Forschung', 'research'),
    overview: panelButton('overview', 'mood', 'Stadtübersicht', 'overview'),
    neighbours: panelButton('neighbours', 'neighbours', 'Nachbarvölker', 'neighbours'),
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
  const home = iconButton('home', 'Zur Stadtmitte', () => game.camera.focus(game.city.center), 'village');
  const world = iconButton('world', 'Neue Welt', () => undefined);
  const renewal = confirmTwice(world, (armed) => {
    setLabel(world, armed ? 'Neue Welt: zum Bestätigen noch einmal drücken' : 'Neue Welt');
    if (armed) feedback.atControl(world, 'Noch einmal drücken: Die neue Welt ersetzt diese hier.');
    else feedback.hide();
  }, () => game.newWorld());

  // Die Taste steht klein am Knopf, damit niemand sie erst suchen muss.
  for (const button of [...Object.values(panels), fog]) {
    const { tipAction } = button.dataset;
    if (tipAction) button.append(createKeyCaps(tipAction as HudAction));
  }
  dock.append(panels.map, build, panels.research, panels.overview, panels.neighbours, panels.log, fog, panels.nation, world, panels.settings, panels.help);
  zoom.append(
    home,
    iconButton('plus', 'Vergrößern', () => game.camera.zoomBy(ZOOM_STEP)),
    iconButton('minus', 'Verkleinern', () => game.camera.zoomBy(1 / ZOOM_STEP)),
  );

  const due = createThrottle(0.5);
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
    update(dt) {
      renewal.update(dt);
      if (!due(dt)) return;
      // Ein Punkt am Knopf sagt leise, dass die Forschung ruht oder ein Angebot wartet.
      setAttr(panels.research, 'data-alert', String(describeResearch(activeView(game)).isHalted));
      setAttr(panels.neighbours, 'data-alert', String(hasOpenOffer(game.state)));
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
