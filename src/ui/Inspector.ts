import type { BuildingState, GameController, Selection } from '../core/contracts';
import { foreignRealm } from '../core/orders';
import { buildingById, cityOfBuilding, restorePrice } from '../core/realm';
import { isOwnCitizen, selectedCitizens } from '../core/selection';
import { BUILDINGS } from '../data/buildings';
import { BUILD_ICONS } from './buildContent';
import { demolishNote, describeStatus, isPausable, needsAttention } from './buildingContent';
import { createBuildingPanel } from './BuildingPanel';
import { createCityActions } from './CityActions';
import { createClearingAction } from './ClearingAction';
import { confirmTwice } from './confirm';
import {
  createBar, createThrottle, el, iconButton, setAttr, setHidden, setPressed, setText, setTip, setTipFacts, textButton,
  type HudPart,
} from './dom';
import { trainingOrders } from './economyContent';
import type { Feedback } from './Feedback';
import { createFunctionButton } from './FunctionPart';
import { formatPercent } from './format';
import { createGroupList } from './GroupList';
import { icon } from './icons';
import { describeSelection, type InspectorModel } from './inspectorContent';
import { createJobGrid } from './JobGrid';
import type { Navigate } from './leads';
import { createRowList } from './RowList';
import { selectionPlace } from './selectionTools';
import { createUnitActions } from './UnitActions';
import { summarizeUnits } from './unitContent';

const PATROL_HINT = 'Klicke auf das Ziel der Patrouille';

export function createInspector(game: GameController, feedback: Feedback, navigate: Navigate): HudPart {
  const element = el('section', 'hud-card hud-panel hud-inspector');
  element.setAttribute('aria-label', 'Auswahl');
  const crest = el('span', 'hud-crest');
  const title = el('h2', 'hud-title');
  const subtitle = el('p', 'hud-subtitle');
  const status = el('span');
  subtitle.append(icon('warn'), status);
  const heading = el('div', 'hud-inspector-heading');
  const city = createCityActions(game, feedback, () => refresh());
  heading.append(title, city.form, subtitle);
  const header = el('header', 'hud-inspector-header');
  header.append(crest, heading);

  const description = el('p', 'hud-description');
  const meterLabel = el('span');
  const meterValue = el('span');
  const meterText = el('div', 'hud-meter-text');
  meterText.append(meterLabel, meterValue);
  const bar = createBar();
  const meter = el('div', 'hud-meter');
  meter.append(meterText, bar.element);
  const about = el('div', 'hud-about');
  about.append(description, meter);
  const rows = createRowList(game);
  const body = el('div', 'hud-inspector-body');
  body.append(about, rows.element);

  const group = createGroupList(game);
  const building = createBuildingPanel(game, feedback, navigate);
  let retraining = false;
  const jobs = createJobGrid(game, feedback, navigate, () => setRetraining(false));
  jobs.element.classList.add('hud-retrain');
  const touch = window.matchMedia('(pointer: coarse)');

  /** Eigenes Gebäude. Fremde zeigt das Menü wie alles andere nur zum Ansehen. */
  const chosenBuilding = (): BuildingState | null => {
    const { selection, state } = game;
    return selection?.kind === 'building' && foreignRealm(state, selection) === null ? buildingById(state, selection.id) : null;
  };
  const ownCitizens = (): number[] => selectedCitizens(game.selection).filter((id) => isOwnCitizen(game.state, id));

  const pause = textButton('pause', 'Pausieren', 'hud-quiet hud-pause', () => {
    const target = chosenBuilding();
    if (target && feedback.accept(game.setPaused(target.id, !target.paused), pause)) refresh();
  });
  const pauseText = pause.querySelector('span') ?? pause;
  const demolish = textButton('demolish', 'Abreißen', 'hud-quiet', () => undefined);
  setTip(demolish, 'Gebäude abreißen');
  const demolition = confirmTwice(demolish, (armed) => {
    const target = chosenBuilding();
    if (armed && target) feedback.atControl(demolish, demolishNote(target), 'info');
    else feedback.hide();
  }, () => {
    const target = chosenBuilding();
    if (target) feedback.accept(game.demolish(target.id), demolish);
  });

  const restore = textButton('restore', '', 'hud-quiet hud-restore', () => {
    const target = chosenBuilding();
    if (target && feedback.accept(game.restore(target.id), restore)) refresh();
  });
  const restoreText = restore.querySelector('span') ?? restore;
  setTip(restore, 'Gebäude restaurieren');
  setTipFacts(restore, ['Der Zustand ist danach sofort wieder bei 100 %.']);

  const retrain = textButton('train', 'Umschulen', 'hud-quiet', () => setRetraining(!retraining));
  setTip(retrain, 'Neuen Beruf in der Schule lernen');
  const quit = textButton('close', 'Ausbildung abbrechen', 'hud-quiet', () => {
    const [id] = selectedCitizens(game.selection);
    if (id !== undefined && feedback.accept(game.cancelTraining(id), quit)) refresh();
  });
  setTip(quit, 'Vor Beginn gibt es das Gold zurück');
  const centre = textButton('target', 'Zentrieren', 'hud-wide hud-centre', () => {
    const place = selectionPlace(game.state, game.selection);
    if (place) game.camera.focus({ x: place.x, y: place.y });
  });
  setTip(centre, 'Kamera auf die Auswahl richten', 'centre');
  const release = textButton('close', 'Auswahl aufheben', 'hud-quiet', () => game.select(null));
  setTip(release, 'Gruppe loslassen', 'cancel');
  const units = createUnitActions(game, navigate, () => refresh());
  const task = createFunctionButton(game, navigate);
  const clearing = createClearingAction(game, feedback, () => refresh());
  const actions = el('div', 'hud-inspector-actions');
  actions.append(task.button, centre, clearing.button, ...units.buttons, ...city.buttons, retrain, quit, release, restore, pause, demolish);
  const close = iconButton('close', 'Auswahl aufheben', () => game.select(null), 'cancel');
  close.classList.add('hud-close');
  element.append(header, body, group.element, jobs.element, building.element, actions, close);

  const showModel = (next: InspectorModel): void => {
    setText(title, next.title);
    setText(status, next.subtitle);
    setText(description, next.description);
    setHidden(description, next.description === '');
    setHidden(meter, next.meter === null);
    setHidden(about, next.description === '' && next.meter === null);
    if (next.meter) {
      setText(meterLabel, next.meter.label);
      setText(meterValue, formatPercent(next.meter.value));
      bar.set(next.meter.value);
    }
    rows.show(next.rows);
    if (centre.disabled !== (next.place === null)) centre.disabled = next.place === null;
  };

  const showBuilding = (target: BuildingState): void => {
    const { names, upkeep } = BUILDINGS[target.type];
    const owner = target.type === 'townHall' ? cityOfBuilding(game.state, target.id) : null;
    setText(title, owner ? `${names[target.nation]} von ${owner.name}` : names[target.nation]);
    const price = restorePrice(game.realm, target);
    setHidden(restore, price === 0);
    setText(restoreText, `Restaurieren, ${price} Gold`);
    setText(status, describeStatus(target));
    setHidden(pause, !isPausable(target));
    setHidden(demolish, target.type === 'townHall');
    setText(pauseText, target.paused ? 'Fortsetzen' : 'Pausieren');
    if (pause.dataset.paused !== String(target.paused)) {
      pause.dataset.paused = String(target.paused);
      pause.firstElementChild?.replaceWith(icon(target.paused ? 'play' : 'pause'));
    }
    setTip(pause, target.paused ? 'Arbeit wieder aufnehmen' : 'Arbeit anhalten');
    setTipFacts(pause, target.paused ? [] : [`Spart ${upkeep} Gold Unterhalt, hebt aber die Wirkung auf.`]);
    centre.disabled = false;
    building.show(target);
  };

  const troopStatus = (ids: readonly number[]): string => {
    if (units.isPatrolling) return PATROL_HINT;
    const { sold, health } = summarizeUnits(game.state.units.filter(({ id }) => ids.includes(id)));
    return `Leben im Schnitt ${formatPercent(health)}, Sold ${sold} Gold je Minute`;
  };

  const refresh = (): void => {
    const { selection } = game;
    if (!selection) return;
    const target = chosenBuilding();
    city.show();
    units.show();
    clearing.show();
    task.show(target);
    setHidden(title, city.isRenaming);
    subtitle.classList.toggle('is-warn', target !== null && needsAttention(target));
    if (target) {
      showBuilding(target);
      return;
    }
    const chosen = ownCitizens();
    const learning = chosen.length === 1 && trainingOrders(game.state).has(chosen[0] ?? -1);
    if (learning && retraining) setRetraining(false);
    setHidden(retrain, chosen.length === 0 || learning);
    setHidden(quit, !learning);
    if (retraining) jobs.show({ ids: chosen });
    if (selection.kind === 'citizens' || selection.kind === 'units') {
      const isTroop = selection.kind === 'units';
      const count = group.show(isTroop ? 'unit' : 'citizen', selection.ids);
      if (count < selection.ids.length) return;
      setText(title, `${count} ${isTroop ? 'Einheiten' : 'Bürger'}`);
      setText(status, isTroop ? troopStatus(selection.ids) : retraining ? 'Wähle den neuen Beruf' : touch.matches ? 'Gruppe' : 'Rechtsklick schickt die Gruppe los');
      centre.disabled = false;
      return;
    }
    const model = describeSelection(game.state, selection);
    if (model) showModel(units.isPatrolling ? { ...model, subtitle: PATROL_HINT } : model);
    else game.select(null);
  };

  /** Zeigt genau den Inhalt, der zur Art der Auswahl gehört. */
  const arrange = (): void => {
    const kind = game.selection?.kind;
    const isBuilding = chosenBuilding() !== null;
    const isGroup = kind === 'citizens' || kind === 'units';
    setHidden(body, isBuilding || isGroup || retraining);
    setHidden(group.element, !isGroup || retraining);
    setHidden(jobs.element, !retraining);
    setHidden(building.element, !isBuilding);
    setHidden(release, !isGroup);
    setHidden(close, isGroup);
    for (const button of [pause, demolish, restore]) setHidden(button, !isBuilding);
    for (const button of [retrain, quit]) setHidden(button, isBuilding || ownCitizens().length === 0);
    setPressed(retrain, retraining);
  };
  function setRetraining(next: boolean): void {
    retraining = next;
    arrange();
    refresh();
  }

  const onSelection = (selection: Selection | null): void => {
    setHidden(element, selection === null);
    demolition.reset();
    building.reset();
    city.reset();
    if (!selection) return;
    const own = chosenBuilding();
    // Nur eigene Gebäude haben das breite Menü mit Abschnitten.
    setAttr(element, 'data-kind', selection.kind === 'building' && !own ? 'foreign' : selection.kind);
    const type = selection.kind === 'building' ? buildingById(game.state, selection.id)?.type : undefined;
    crest.replaceChildren(icon(type ? BUILD_ICONS[type] : selection.kind));
    for (const part of [body, group.element, building.element]) part.scrollTop = 0;
    setRetraining(false);
  };
  onSelection(game.selection);

  const due = createThrottle(0.2);
  const offs = [
    game.on('selectionChanged', ({ selection }) => onSelection(selection)),
  ];
  return {
    element,
    update(dt) {
      demolition.update(dt);
      if (due(dt)) refresh();
    },
    destroy() {
      units.destroy();
      offs.forEach((off) => off());
    },
  };
}
