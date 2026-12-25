import './hud.css';
import './hud-panels.css';
import './hud-desktop.css';
import './hud-compact.css';
import type { GameController, Hud } from '../core/contracts';
import { groupSelection } from '../core/selection';
import { NATIONS } from '../data/nations';
import { applyNationColors } from './colors';
import { createContextMenu } from './ContextMenu';
import { el } from './dom';
import { createHelpPanel } from './HelpPanel';
import { bindInput } from './input';
import { createInspector } from './Inspector';
import { createMinimap } from './Minimap';
import { createNationSwitcher } from './NationSwitcher';
import { createNoticeTicker } from './NoticeTicker';
import { neighbourCitizen, nextNation, selectionPlace } from './selectionTools';
import { createSpeedControl } from './SpeedControl';
import { createToolbar, type PanelId } from './Toolbar';
import { createTooltips } from './Tooltip';
import { createVillageCard } from './VillageCard';

/** Dieselbe Bedingung wie in hud-compact.css. */
const COMPACT = '(pointer: coarse), (max-width: 899.98px)';

/** Baut das HUD. Es liest den Zustand und steuert das Spiel ausschließlich über den GameController. */
export function createHud(host: HTMLElement, game: GameController): Hud {
  const root = el('div', 'hud');
  const compact = window.matchMedia(COMPACT);
  let open: PanelId | null = null;

  const showPanels = (): void => {
    root.dataset.panel = open ?? (game.selection ? 'inspector' : 'none');
    toolbar.showPanel(open);
  };
  const setPanel = (panel: PanelId | null): void => {
    open = panel;
    showPanels();
  };
  const togglePanel = (panel: PanelId): void => setPanel(open === panel ? null : panel);

  const village = createVillageCard(game);
  const nations = createNationSwitcher(game);
  const minimap = createMinimap(game);
  const ticker = createNoticeTicker(game);
  const speed = createSpeedControl(game);
  const inspector = createInspector(game);
  const help = createHelpPanel(() => setPanel(null));
  const toolbar = createToolbar(game, ticker, togglePanel);
  const menu = createContextMenu(game, () => tooltips.hide());
  const tooltips = createTooltips(root, game, () => menu.isOpen);
  const parts = [village, nations, minimap, ticker, speed, inspector, help, toolbar, menu, tooltips];

  const section = (name: string, ...children: HTMLElement[]): HTMLElement => {
    const element = el('div', `hud-${name}`);
    element.append(...children);
    return element;
  };
  root.append(
    section('top', village.element, nations.element, speed.element),
    section('middle', ticker.element, help.element),
    section('bottom', minimap.element, section('deck', inspector.element), section('tools', toolbar.dock, toolbar.zoom)),
    menu.element,
    tooltips.element,
  );

  const applyColors = (): void => applyNationColors(root, NATIONS[game.state.settlement.nation]);
  const focusVillage = (): void => game.camera.focus(game.state.settlement.center);
  const focusSelection = (): void => {
    const place = selectionPlace(game.state, game.selection);
    if (place) game.camera.focus({ x: place.x, y: place.y });
  };
  const stepCitizen = (step: 1 | -1): void => {
    const id = neighbourCitizen(game.state, game.selection, step);
    if (id === null) return;
    game.select({ kind: 'citizen', id });
    focusSelection();
  };
  /** Ein Schritt je Druck: Menü, Bereich, Auswahl, zuletzt der Tastaturfokus. */
  const cancel = (): void => {
    tooltips.hide();
    if (menu.close()) return;
    if (open) setPanel(null);
    else if (game.selection) game.select(null);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  applyColors();
  showPanels();
  host.replaceChildren(root);

  const offs = [
    game.on('nationChanged', applyColors),
    game.on('stateReplaced', applyColors),
    game.on('selectionChanged', () => {
      // Auf dem Desktop ist neben der Auswahl Platz für die Hilfe, so lässt sich beim Lesen ausprobieren.
      if (compact.matches || open !== 'help') setPanel(null);
      else showPanels();
    }),
    bindInput(root, {
      pause: speed.togglePause,
      speed1: () => game.setSpeed(1),
      speed2: () => game.setSpeed(2),
      speed4: () => game.setSpeed(4),
      village: focusVillage,
      centre: focusSelection,
      nextCitizen: () => stepCitizen(1),
      previousCitizen: () => stepCitizen(-1),
      allCitizens: () => game.select(groupSelection(game.state.citizens.map(({ id }) => id))),
      fog: () => game.setFogEnabled(!game.state.fog.enabled),
      nation: () => game.setNation(nextNation(game.state.settlement.nation)),
      help: () => {
        togglePanel('help');
        if (open === 'help') help.focus();
      },
      cancel,
    }),
  ];

  return {
    update(dt) {
      for (const part of parts) part.update(dt);
    },
    destroy() {
      for (const off of offs) off();
      for (const part of parts) part.destroy();
      root.remove();
    },
  };
}
