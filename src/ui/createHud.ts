import './hud.css';
import './hud-panels.css';
import './hud-economy.css';
import './hud-city.css';
import './hud-explain.css';
import './hud-realm.css';
import './hud-desktop.css';
import './hud-compact.css';
import type { BuildingId, GameController, Hud } from '../core/contracts';
import { buildingById, citiesOf } from '../core/realm';
import { groupSelection } from '../core/selection';
import { NATIONS } from '../data/nations';
import { applyNationColors } from './colors';
import { createBuildMenu } from './BuildMenu';
import { createCitySwitcher } from './CitySwitcher';
import { activeView } from './cityView';
import { createContextMenu } from './ContextMenu';
import { createDiplomacyPanel } from './DiplomacyPanel';
import { el } from './dom';
import { createEndScreen } from './EndScreen';
import { createEventTicker } from './EventTicker';
import { createFeedback } from './Feedback';
import { createHelpPanel } from './HelpPanel';
import { bindInput } from './input';
import { createInspector } from './Inspector';
import { buildingForWish, finished, leadToBuilding, type Lead } from './leads';
import { createMinimap } from './Minimap';
import { createNationSwitcher } from './NationSwitcher';
import { createOverviewPanel } from './OverviewPanel';
import { createPlacementHint } from './PlacementHint';
import { createResearchPanel } from './ResearchPanel';
import { createResourceBar } from './ResourceBar';
import { createResourceCard } from './ResourceCard';
import { neighbourCitizen, selectionPlace } from './selectionTools';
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
    if (panel === 'research') research.refresh();
    if (panel === 'overview') overview.refresh();
    if (panel === 'neighbours') neighbours.refresh();
    showPanels();
  };
  const openBuildMenu = (type?: BuildingId): void => {
    setPanel('build');
    build.focus(type);
  };
  const openBuilding = (id: number): void => {
    const building = buildingById(game.state, id);
    if (!building) return;
    // Ist das Gebäude schon gewählt, meldet das Spiel keine neue Auswahl.
    closePanel();
    game.select({ kind: 'building', id });
    game.camera.focus({ x: building.x + building.size / 2, y: building.y + building.size / 2 });
  };
  const openCitizen = (id: number): void => {
    const citizen = game.state.citizens.find((entry) => entry.id === id);
    if (!citizen) return;
    setPanel(null);
    game.select({ kind: 'citizen', id });
    game.camera.focus({ x: citizen.x, y: citizen.y });
  };
  const selectTroops = (): void => {
    const own = game.state.units.filter(({ realmId }) => realmId === game.realm.id);
    if (own.length > 0) game.select(groupSelection('unit', own.map(({ id }) => id)));
  };
  /** Führt von einem Hinweis zu dem, was hilft. */
  function navigate(lead: Lead): void {
    switch (lead.to) {
      case 'research':
        setPanel('research');
        research.focus(lead.tech);
        break;
      case 'build': openBuildMenu(lead.type); break;
      case 'building': openBuilding(lead.id); break;
      case 'citizen': openCitizen(lead.id); break;
      case 'overview': case 'neighbours': setPanel(lead.to); break;
      case 'troops': selectTroops(); break;
      case 'resource': resources.open(lead.id); break;
      case 'wish': navigate(leadToBuilding(activeView(game), buildingForWish(lead.wish))); break;
      case 'school': case 'hall': {
        const type = lead.to === 'hall' ? 'townHall' : 'school';
        const id = finished(game.city, type);
        if (id === null) navigate(leadToBuilding(activeView(game), type));
        else openBuilding(id);
      }
    }
  }
  const togglePanel = (panel: PanelId): void => setPanel(open === panel ? null : panel);
  const closePanel = (): void => setPanel(null);

  // Zuerst, damit eine Antwort dem Tooltip des nächsten Bedienelements Platz macht.
  const feedback = createFeedback(root);
  const village = createVillageCard(game, () => togglePanel('overview'));
  const cities = createCitySwitcher(game);
  const resources = createResourceBar(game, (id, entry) => {
    const isOpen = open === 'resource' && card.current === id;
    card.show(id, entry);
    setPanel(isOpen ? null : 'resource');
  });
  const card = createResourceCard(game, { close: closePanel, navigate });
  const speed = createSpeedControl(game);
  const ticker = createEventTicker(root, game, navigate, closePanel);
  const help = createHelpPanel(closePanel);
  const minimap = createMinimap(game);
  const inspector = createInspector(game, feedback, navigate);
  const build = createBuildMenu(game, feedback, navigate, closePanel);
  const research = createResearchPanel(game, feedback, navigate, closePanel);
  const overview = createOverviewPanel(game, feedback, navigate, closePanel);
  const neighbours = createDiplomacyPanel(game, feedback, navigate, closePanel);
  const placing = createPlacementHint(root, game, feedback);
  const nations = createNationSwitcher(game, closePanel);
  const settings = createSettingsPanel(game, closePanel);
  const toolbar = createToolbar(game, feedback, togglePanel);
  const menu = createContextMenu(game, feedback, { onOpen: () => tooltips.hide(), openBuildMenu, navigate });
  const tooltips = createTooltips(root, game, () => menu.isOpen || feedback.isOpen);
  const end = createEndScreen(game);
  const parts = [
    feedback, village, cities, resources, card, speed, ticker, help, minimap, inspector, build, research, overview, neighbours, placing, nations, settings,
    toolbar, menu, tooltips, end,
  ];

  const section = (name: string, ...children: HTMLElement[]): HTMLElement => {
    const element = el('div', `hud-${name}`);
    element.append(...children);
    return element;
  };
  root.append(
    section('top', village.element, resources.element, speed.element),
    section('middle', section('news', cities.element, ticker.element), card.element, help.element),
    section(
      'bottom',
      minimap.element,
      section('deck', inspector.element, build.element, research.element, overview.element, neighbours.element, placing.element),
      section('tools', nations.element, settings.element, ticker.history, toolbar.dock, toolbar.zoom),
    ),
    menu.element,
    tooltips.element,
    feedback.element,
    end.element,
  );

  const applyColors = (): void => applyNationColors(root, NATIONS[game.realm.nation]);
  const focusVillage = (): void => game.camera.focus(game.city.center);
  const focusSelection = (): void => {
    const place = selectionPlace(game.state, game.selection);
    if (place) game.camera.focus({ x: place.x, y: place.y });
  };
  const nextCity = (): void => {
    const own = citiesOf(game.state, game.realm.id);
    const next = own[(own.findIndex(({ id }) => id === game.city.id) + 1) % own.length];
    if (next && next.id !== game.city.id) game.setCity(next.id);
  };
  const stepCitizen = (step: 1 | -1): void => {
    const id = neighbourCitizen(activeView(game), game.selection, step);
    if (id === null) return;
    game.select({ kind: 'citizen', id });
    focusSelection();
  };
  /** Ein Schritt je Druck: Menü, Bauplatz, Bereich, Auswahl, zuletzt der Tastaturfokus. */
  const cancel = (): void => {
    tooltips.hide();
    feedback.hide();
    if (menu.close()) return;
    if (end.isOpen) {
      end.close();
      return;
    }
    if (game.placement) game.cancelPlacement();
    else if (open) closePanel();
    else if (game.selection) game.select(null);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  applyColors();
  showPanels();
  host.replaceChildren(root);

  const offs = [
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
      allCitizens: () => game.select(groupSelection('citizen', activeView(game).citizens.map(({ id }) => id))),
      allUnits: selectTroops,
      patrol: () => game.startPatrol(),
      halt: () => game.stopUnits(),
      turn: () => game.turnPlacement(),
      neighbours: () => togglePanel('neighbours'),
      build: () => {
        if (open === 'build') closePanel();
        else openBuildMenu();
      },
      nextCity,
      research: () => togglePanel('research'),
      overview: () => togglePanel('overview'),
      fog: () => game.setFogEnabled(!game.state.fog.enabled),
      nation: () => togglePanel('nation'),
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
