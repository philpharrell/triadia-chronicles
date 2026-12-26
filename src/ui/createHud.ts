import './hud.css';
import './hud-panels.css';
import './hud-economy.css';
import './hud-explain.css';
import './hud-desktop.css';
import './hud-compact.css';
import type { GameController, Hud } from '../core/contracts';
import { groupSelection } from '../core/selection';
import { NATIONS } from '../data/nations';
import { applyNationColors } from './colors';
import { createBuildMenu } from './BuildMenu';
import { createContextMenu } from './ContextMenu';
import { el } from './dom';
import { createEventTicker } from './EventTicker';
import { createFeedback } from './Feedback';
import { createHelpPanel } from './HelpPanel';
import { bindInput } from './input';
import { createInspector } from './Inspector';
import { createMinimap } from './Minimap';
import { createNationSwitcher } from './NationSwitcher';
import { createPlacementHint } from './PlacementHint';
import { createResourceBar } from './ResourceBar';
import { createResourceCard } from './ResourceCard';
import { neighbourCitizen, nextNation, selectionPlace } from './selectionTools';
import { createSettingsPanel } from './SettingsPanel';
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
    root.dataset.panel = open ?? (game.placement ? 'placing' : game.selection ? 'inspector' : 'none');
    toolbar.showPanel(open);
    resources.mark(open === 'resource' ? card.current : null);
  };
  const setPanel = (panel: PanelId | null): void => {
    open = panel;
    // Wer das Baumenü öffnet, wählt neu. Alles andere darf neben dem Bauplatz offen sein.
    if (panel === 'build') {
      game.cancelPlacement();
      build.refresh();
    }
    showPanels();
  };
  const togglePanel = (panel: PanelId): void => setPanel(open === panel ? null : panel);
  const closePanel = (): void => setPanel(null);

  // Zuerst, damit eine Antwort dem Tooltip des nächsten Bedienelements Platz macht.
  const feedback = createFeedback(root);
  const village = createVillageCard(game);
  const resources = createResourceBar(game, (id, entry) => {
    const isOpen = open === 'resource' && card.current === id;
    card.show(id, entry);
    setPanel(isOpen ? null : 'resource');
  });
  const card = createResourceCard(game, { close: closePanel, openBuildMenu: () => openBuildMenu() });
  const speed = createSpeedControl(game);
  const ticker = createEventTicker(root, game, closePanel);
  const help = createHelpPanel(closePanel);
  const minimap = createMinimap(game);
  const inspector = createInspector(game, feedback);
  const build = createBuildMenu(game, feedback, closePanel);
  const placing = createPlacementHint(root, game, feedback);
  const nations = createNationSwitcher(game);
  const settings = createSettingsPanel(game, closePanel);
  const toolbar = createToolbar(game, feedback, togglePanel);
  const openBuildMenu = (): void => {
    setPanel('build');
    build.focus();
  };
  const menu = createContextMenu(game, feedback, { onOpen: () => tooltips.hide(), openBuildMenu });
  const tooltips = createTooltips(root, game, () => menu.isOpen || feedback.isOpen);
  const parts = [
    feedback, village, resources, card, speed, ticker, help, minimap, inspector, build, placing, nations, settings, toolbar,
    menu, tooltips,
  ];

  const section = (name: string, ...children: HTMLElement[]): HTMLElement => {
    const element = el('div', `hud-${name}`);
    element.append(...children);
    return element;
  };
  root.append(
    section('top', village.element, resources.element, speed.element),
    section('middle', ticker.element, card.element, help.element),
    section(
      'bottom',
      minimap.element,
      section('deck', inspector.element, build.element, placing.element),
      section('tools', nations.element, settings.element, ticker.history, toolbar.dock, toolbar.zoom),
    ),
    menu.element,
    tooltips.element,
    feedback.element,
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
  /** Ein Schritt je Druck: Menü, Bauplatz, Bereich, Auswahl, zuletzt der Tastaturfokus. */
  const cancel = (): void => {
    tooltips.hide();
    feedback.hide();
    if (menu.close()) return;
    if (game.placement) game.cancelPlacement();
    else if (open) closePanel();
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
      if (compact.matches || open !== 'help') closePanel();
      else showPanels();
    }),
    game.on('placementChanged', () => {
      if (open === 'build' && game.placement) closePanel();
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
      build: () => {
        if (open === 'build') closePanel();
        else openBuildMenu();
      },
      fog: () => game.setFogEnabled(!game.state.fog.enabled),
      nation: () => game.setNation(nextNation(game.state.settlement.nation)),
      settings: () => {
        togglePanel('settings');
        if (open === 'settings') settings.focus();
      },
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
