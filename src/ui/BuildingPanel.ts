import type { BuildingState, GameController } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { buildingRows, populationRows } from './buildingContent';
import { activeView } from './cityView';
import { createBar, el, part, setAttr, setHidden, setText } from './dom';
import type { Feedback } from './Feedback';
import { formatPercent } from './format';
import type { Navigate } from './leads';
import { createFunctionPart } from './FunctionPart';
import { createMarketPanel } from './MarketPanel';
import { MONEY_TITLE, moneyRows } from './moneyContent';
import { isMuster, isOutpost } from './musterContent';
import { createMusterPanel } from './MusterPanel';
import { createOperatorPanel } from './OperatorPanel';
import { createOutpostPanel } from './OutpostPanel';
import { createRowList } from './RowList';
import { createSchoolPanel } from './SchoolPanel';
import { createStoragePanel } from './StoragePanel';

export interface BuildingPanel {
  readonly element: HTMLElement;
  show(building: BuildingState): void;
  /** Schließt offene Auswahlen, wenn ein anderes Ziel gewählt wird. */
  reset(): void;
}

/** Inhalt des Gebäudemenüs. Jedes Gebäude zeigt nur die Abschnitte, die es wirklich hat. */
export function createBuildingPanel(game: GameController, feedback: Feedback, navigate: Navigate): BuildingPanel {
  const element = el('div', 'hud-building');

  const description = el('p', 'hud-description');
  const meterLabel = el('span');
  const meterValue = el('span');
  const meterText = el('div', 'hud-meter-text');
  meterText.append(meterLabel, meterValue);
  const bar = createBar();
  const meter = el('div', 'hud-meter');
  meter.append(meterText, bar.element);
  const about = el('div', 'hud-part hud-about');
  about.append(description, meter);

  const facts = createRowList(game);
  const factsPart = el('div', 'hud-part hud-part-facts');
  factsPart.append(facts.element);

  const bedGrid = el('div', 'hud-beds');
  bedGrid.setAttribute('role', 'img');
  const beds = Array.from({ length: 9 }, () => {
    const bed = createBar();
    bedGrid.append(bed.element);
    return bed;
  });
  const bedsPart = part('Beete', 'hud-part-beds', bedGrid);

  let shown: BuildingState | null = null;
  const operator = createOperatorPanel(game, feedback, navigate, () => { if (shown) show(shown); });
  const storage = createStoragePanel(game, feedback);
  const school = createSchoolPanel(game, feedback, navigate);
  const market = createMarketPanel(game, feedback);
  const muster = createMusterPanel(game, feedback, navigate);
  const outpost = createOutpostPanel(game, feedback);
  const task = createFunctionPart(game);
  const people = createRowList(game);
  const money = createRowList(game);
  const peoplePart = part('Bevölkerung', 'hud-part-people', people.element);
  const moneyPart = part(MONEY_TITLE, 'hud-part-money', money.element);
  element.append(
    operator.post, operator.choice, task.element, about, bedsPart, factsPart, storage.stock, storage.converter,
    school.queue, school.training, market.goods, market.rule, market.partners, muster.queue, muster.recruits, outpost.element,
    peoplePart, moneyPart,
  );

  const showAbout = (building: BuildingState): void => {
    const site = building.status === 'site';
    const value = site ? building.construction : building.hp / Math.max(1, building.maxHp);
    setText(description, BUILDINGS[building.type].description);
    setText(meterLabel, site ? 'Baufortschritt' : 'Zustand');
    setText(meterValue, formatPercent(value));
    bar.set(value);
    facts.show(buildingRows(building));
  };

  function show(building: BuildingState): void {
    shown = building;
    const { type, status } = building;
    const ready = status !== 'site';
    const hall = ready && type === 'townHall';
    const stores = hall || (ready && type === 'warehouse');
    const teaches = ready && type === 'school';
    const trades = ready && type === 'market';
    const drills = ready && isMuster(type);
    const guards = ready && isOutpost(type);
    const hasPost = operator.show(building);
    const hasTask = task.show(building);
    // Die Auswahl eines Betreibers braucht den Platz der übrigen Angaben.
    const { isChoosing } = operator;
    setAttr(element, 'data-menu', hall ? 'hall' : stores ? 'store' : teaches ? 'school' : trades ? 'market' : drills ? 'muster' : hasPost ? 'post' : 'plain');
    setHidden(operator.post, !hasPost);
    setHidden(operator.choice, !isChoosing);
    setHidden(task.element, !hasTask || isChoosing);
    setHidden(about, stores || teaches || trades || drills || isChoosing);
    setHidden(factsPart, hall || teaches || trades || drills || isChoosing);
    setHidden(bedsPart, !ready || building.beds.length === 0 || isChoosing);
    for (const node of [storage.stock, storage.converter]) setHidden(node, !stores);
    for (const node of [school.queue, school.training]) setHidden(node, !teaches);
    for (const node of [market.goods, market.rule, market.partners]) setHidden(node, !trades || isChoosing);
    for (const node of [muster.queue, muster.recruits]) setHidden(node, !drills || isChoosing);
    setHidden(outpost.element, !guards);
    for (const node of [peoplePart, moneyPart]) setHidden(node, !hall);
    if (!hall && !teaches) showAbout(building);
    if (stores) storage.show();
    if (teaches) school.show(building);
    if (trades) market.show();
    if (drills) muster.show(building);
    if (guards) outpost.show(building);
    if (hall) {
      people.show(populationRows(activeView(game)));
      money.show(moneyRows(activeView(game)));
    }
    if (building.beds.length > 0) {
      beds.forEach((bed, index) => {
        const growth = building.beds[index] ?? 0;
        bed.set(growth);
        setAttr(bed.element, 'data-ripe', String(growth >= 1));
      });
      setAttr(bedGrid, 'aria-label', building.beds.map((growth, index) => `Beet ${index + 1}: ${formatPercent(growth)}`).join(', '));
    }
  }

  return { element, show, reset: operator.reset };
}
