import type { BuildingState, GameController } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { buildingRows, financeRows, populationRows } from './buildingContent';
import { createBar, el, part, setAttr, setHidden, setText } from './dom';
import type { Feedback } from './Feedback';
import { formatPercent } from './format';
import { createRowList } from './RowList';
import { createSchoolPanel } from './SchoolPanel';
import { createStoragePanel } from './StoragePanel';

export interface BuildingPanel {
  readonly element: HTMLElement;
  show(building: BuildingState): void;
}

/** Inhalt des Gebäudemenüs. Jedes Gebäude zeigt nur die Abschnitte, die es wirklich hat. */
export function createBuildingPanel(game: GameController, feedback: Feedback): BuildingPanel {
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

  const storage = createStoragePanel(game, feedback);
  const school = createSchoolPanel(game, feedback);
  const people = createRowList(game);
  const money = createRowList(game);
  const peoplePart = part('Bevölkerung', 'hud-part-people', people.element);
  const moneyPart = part('Gold je Abrechnung', 'hud-part-money', money.element);
  element.append(
    about, bedsPart, factsPart, storage.stock, storage.converter, school.queue, school.training, peoplePart, moneyPart,
  );

  const showAbout = (building: BuildingState): void => {
    const site = building.status === 'site';
    const value = site ? building.construction : building.hp / Math.max(1, building.maxHp);
    setText(description, BUILDINGS[building.type].description);
    setText(meterLabel, site ? 'Baufortschritt' : 'Zustand');
    setText(meterValue, formatPercent(value));
    bar.set(value);
    facts.show(buildingRows(game.state, building));
  };

  return {
    element,
    show(building) {
      const { type, status } = building;
      const ready = status !== 'site';
      const hall = ready && type === 'townHall';
      const stores = hall || (ready && type === 'warehouse');
      const teaches = ready && type === 'school';
      setAttr(element, 'data-menu', hall ? 'hall' : stores ? 'store' : teaches ? 'school' : 'plain');
      setHidden(about, stores || teaches);
      setHidden(factsPart, hall || teaches);
      setHidden(bedsPart, !ready || building.beds.length === 0);
      for (const node of [storage.stock, storage.converter]) setHidden(node, !stores);
      for (const node of [school.queue, school.training]) setHidden(node, !teaches);
      for (const node of [peoplePart, moneyPart]) setHidden(node, !hall);
      if (!hall && !teaches) showAbout(building);
      if (stores) storage.show();
      if (teaches) school.show(building);
      if (hall) {
        people.show(populationRows(game.state));
        money.show(financeRows(game.state));
      }
      if (building.beds.length > 0) {
        beds.forEach((bed, index) => {
          const growth = building.beds[index] ?? 0;
          bed.set(growth);
          setAttr(bed.element, 'data-ripe', String(growth >= 1));
        });
        setAttr(bedGrid, 'aria-label', building.beds.map((growth, index) => `Beet ${index + 1}: ${formatPercent(growth)}`).join(', '));
      }
    },
  };
}
