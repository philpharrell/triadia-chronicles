import type { GameController, SettlementState } from '../core/contracts';
import { buildingById, citiesOf, cityById, cityOfBuilding } from '../core/realm';
import { selectedCitizens } from '../core/selection';
import { CITY_NAME_LENGTH, FOUNDING_COMPANIONS } from '../data/rules';
import { FOUNDING_PRICE } from './buildContent';
import { viewOfCity } from './cityView';
import { el, iconButton, setAttr, setHidden, setText, setTip, setTipFacts, textButton } from './dom';
import type { Feedback } from './Feedback';
import { finished } from './leads';
import { createLines } from './lines';
import { cityRestorePrice } from './moodContent';

/** Knöpfe des Auswahlmenüs, die eine ganze Stadt betreffen: umbenennen, restaurieren, gründen, umziehen. */
export interface CityActions {
  readonly buttons: readonly HTMLElement[];
  /** Eingabe des neuen Namens, steht im Kopf des Menüs. */
  readonly form: HTMLElement;
  /** Der Name wird gerade geändert, die Überschrift macht Platz. */
  readonly isRenaming: boolean;
  show(): void;
  reset(): void;
}

export function createCityActions(game: GameController, feedback: Feedback, onChange: () => void): CityActions {
  let renaming = false;

  /** Eigene Stadt, deren Rathaus gewählt ist. */
  const chosenCity = (): SettlementState | null => {
    const { selection, state } = game;
    if (selection?.kind !== 'building' || buildingById(state, selection.id)?.type !== 'townHall') return null;
    const city = cityOfBuilding(state, selection.id);
    return city?.realmId === game.realm.id ? city : null;
  };

  const form = el('form', 'hud-rename');
  const input = el('input', 'hud-text');
  input.type = 'text';
  input.maxLength = CITY_NAME_LENGTH;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Neuer Name der Stadt');
  const setRenaming = (next: boolean): void => {
    renaming = next;
    onChange();
    if (!next) {
      input.blur();
      return;
    }
    input.value = chosenCity()?.name ?? '';
    input.focus({ preventScroll: true });
    input.select();
  };
  const save = iconButton('check', 'Namen übernehmen', () => form.requestSubmit());
  form.append(input, save);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const city = chosenCity();
    const name = input.value.trim();
    if (!city) return;
    if (name === '') feedback.atControl(input, 'Gib deiner Stadt einen Namen.');
    else if (feedback.accept(game.renameCity(city.id, name), input)) setRenaming(false);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    setRenaming(false);
  });

  const rename = textButton('edit', 'Umbenennen', 'hud-quiet', () => setRenaming(!renaming));
  setTip(rename, 'Der Stadt einen anderen Namen geben');
  const restore = textButton('restore', '', 'hud-quiet', () => {
    const city = chosenCity();
    if (city && feedback.accept(game.restoreAll(city.id), restore)) onChange();
  });
  const restoreText = restore.querySelector('span') ?? restore;
  setTip(restore, 'Alle Gebäude in Stadt restaurieren');

  const found = textButton('founder', 'Stadt gründen', 'hud-wide', () => {
    const [id] = selectedCitizens(game.selection);
    if (id !== undefined) game.startFounding(id);
  });
  setTip(found, 'Platz für eine neue Stadt wählen');
  setTipFacts(found, [
    'Der Platz muss erkundet sein und außerhalb deiner Städte liegen.',
    `Er nimmt mit: ${FOUNDING_PRICE}.`,
    `Bis zu ${FOUNDING_COMPANIONS} freie Träger begleiten ihn, wenn zu Hause genug bleiben. Dort wird er Baumeister.`,
  ]);

  const moves = createLines<{ id: number; name: string }>('div', 'hud-moves', () => {
    let cityId = -1;
    const button = textButton('home', '', 'hud-quiet', () => {
      const city = cityById(game.state, cityId);
      const hall = city && finished(city, 'townHall');
      if (hall !== null) game.command({ kind: 'building', id: hall });
    });
    const text = button.querySelector('span') ?? button;
    setTipFacts(button, ['Wer umzieht, wohnt, isst und arbeitet danach dort.']);
    return {
      element: button,
      show({ id, name }) {
        cityId = id;
        setText(text, `Nach ${name}`);
        setTip(button, `Nach ${name} umziehen`);
      },
    };
  });

  return {
    buttons: [found, moves.element, rename, restore],
    form,
    get isRenaming() { return renaming; },
    show() {
      const { state, selection } = game;
      const city = chosenCity();
      if (!city) renaming = false;
      setHidden(form, !renaming);
      setHidden(rename, !city);
      setAttr(rename, 'aria-pressed', String(renaming));
      const price = city ? cityRestorePrice(viewOfCity(state, city)) : 0;
      setHidden(restore, price === 0);
      setText(restoreText, `Alles restaurieren, ${price} Gold`);

      const ids = selectedCitizens(selection);
      const chosen = state.citizens.filter(({ id }) => ids.includes(id));
      const [first] = chosen;
      const isFree = first !== undefined && !['toSchool', 'learn', 'found'].includes(first.task);
      setHidden(found, chosen.length !== 1 || first?.profession !== 'cityFounder' || !isFree);
      const targets = chosen.length === 0 || !isFree ? []
        : citiesOf(state, game.realm.id).filter(({ id }) => chosen.some(({ cityId }) => cityId !== id));
      setHidden(moves.element, targets.length === 0);
      moves.show(targets);
    },
    reset() { renaming = false; },
  };
}
