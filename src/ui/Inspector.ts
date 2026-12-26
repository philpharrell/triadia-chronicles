import type { BuildingId, BuildingState, GameController, Selection } from '../core/contracts';
import { selectedCitizens } from '../core/selection';
import { BUILDINGS } from '../data/buildings';
import { BUILD_ICONS } from './buildContent';
import { demolishNote, describeStatus, isPausable, needsAttention } from './buildingContent';
import { createBuildingPanel } from './BuildingPanel';
import { confirmTwice } from './confirm';
import {
  createBar, createThrottle, el, iconButton, setAttr, setHidden, setPressed, setText, setTip, setTipFacts, textButton,
  type HudPart,
} from './dom';
import { trainingOrders } from './economyContent';
import type { Feedback } from './Feedback';
import { formatPercent } from './format';
import { createGroupList } from './GroupList';
import { icon, type IconName } from './icons';
import { describeSelection, type InspectorModel } from './inspectorContent';
import { createJobGrid } from './JobGrid';
import { createRowList } from './RowList';
import { selectionPlace } from './selectionTools';

const ICONS: Partial<Record<BuildingId, IconName>> = BUILD_ICONS;

export function createInspector(game: GameController, feedback: Feedback): HudPart {
  const element = el('section', 'hud-card hud-panel hud-inspector');
  element.setAttribute('aria-label', 'Auswahl');
  const crest = el('span', 'hud-crest');
  const title = el('h2', 'hud-title');
  const subtitle = el('p', 'hud-subtitle');
  const status = el('span');
  subtitle.append(icon('warn'), status);
  const heading = el('div', 'hud-inspector-heading');
  heading.append(title, subtitle);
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
  const building = createBuildingPanel(game, feedback);
  let retraining = false;
  const jobs = createJobGrid(game, feedback, () => setRetraining(false));
  jobs.element.classList.add('hud-retrain');
  const touch = window.matchMedia('(pointer: coarse)');

  const chosenBuilding = (): BuildingState | undefined => {
    const { selection, state } = game;
    return selection?.kind === 'building' ? state.settlement.buildings.find(({ id }) => id === selection.id) : undefined;
  };

  const pause = textButton('pause', 'Pausieren', 'hud-quiet', () => {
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

  const retrain = textButton('train', 'Umschulen', 'hud-quiet', () => setRetraining(!retraining));
  setTip(retrain, 'Neuen Beruf in der Schule lernen');
  const quit = textButton('close', 'Ausbildung abbrechen', 'hud-quiet', () => {
    const [id] = selectedCitizens(game.selection);
    if (id !== undefined && feedback.accept(game.cancelTraining(id), quit)) refresh();
  });
  setTip(quit, 'Vor Beginn gibt es das Gold zurück');
  const centre = textButton('target', 'Zentrieren', 'hud-wide', () => {
    const place = selectionPlace(game.state, game.selection);
    if (place) game.camera.focus({ x: place.x, y: place.y });
  });
  setTip(centre, 'Kamera auf die Auswahl richten', 'centre');
  const release = textButton('close', 'Auswahl aufheben', 'hud-quiet', () => game.select(null));
  setTip(release, 'Gruppe loslassen', 'cancel');
  const actions = el('div', 'hud-inspector-actions');
  actions.append(centre, retrain, quit, release, pause, demolish);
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
    setText(title, names[target.nation]);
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

  const refresh = (): void => {
    const { selection } = game;
    if (!selection) return;
    const target = chosenBuilding();
    subtitle.classList.toggle('is-warn', target !== undefined && needsAttention(target));
    if (target) {
      showBuilding(target);
      return;
    }
    const chosen = selectedCitizens(selection);
    const learning = chosen.length === 1 && trainingOrders(game.state).has(chosen[0] ?? -1);
    if (learning && retraining) setRetraining(false);
    setHidden(retrain, chosen.length === 0 || learning);
    setHidden(quit, !learning);
    if (retraining) jobs.show({ ids: chosen });
    if (selection.kind === 'citizens') {
      const count = group.show(selection.ids);
      if (count < selection.ids.length) return;
      setText(title, `${count} Bürger`);
      setText(status, retraining ? 'Wähle den neuen Beruf' : touch.matches ? 'Gruppe' : 'Rechtsklick schickt die Gruppe los');
      centre.disabled = false;
      return;
    }
    const model = describeSelection(game.state, selection);
    if (model) showModel(model);
    else game.select(null);
  };

  /** Zeigt genau den Inhalt, der zur Art der Auswahl gehört. */
  const arrange = (): void => {
    const kind = game.selection?.kind;
    const isBuilding = kind === 'building';
    setHidden(body, isBuilding || kind === 'citizens' || retraining);
    setHidden(group.element, kind !== 'citizens' || retraining);
    setHidden(jobs.element, !retraining);
    setHidden(building.element, !isBuilding);
    setHidden(release, kind !== 'citizens');
    setHidden(close, kind === 'citizens');
    for (const button of [pause, demolish]) setHidden(button, !isBuilding);
    for (const button of [retrain, quit]) setHidden(button, isBuilding);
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
    if (!selection) return;
    setAttr(element, 'data-kind', selection.kind);
    const type = chosenBuilding()?.type;
    crest.replaceChildren(icon((type && ICONS[type]) ?? selection.kind));
    for (const part of [body, group.element, building.element]) part.scrollTop = 0;
    setRetraining(false);
  };
  onSelection(game.selection);

  const due = createThrottle(0.2);
  const offs = [
    game.on('selectionChanged', ({ selection }) => onSelection(selection)),
    game.on('nationChanged', refresh),
  ];
  return {
    element,
    update(dt) {
      demolition.update(dt);
      if (due(dt)) refresh();
    },
    destroy: () => offs.forEach((off) => off()),
  };
}
