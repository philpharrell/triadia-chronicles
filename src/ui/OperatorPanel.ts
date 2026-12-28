import type { BuildingState, GameController, ProfessionId, TechId, Trainee } from '../core/contracts';
import { PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import {
  createBar, el, iconButton, part, setAttr, setHidden, setPressed, setText, setTip, setTipFacts, textButton,
} from './dom';
import type { Feedback } from './Feedback';
import { asObject } from './labels';
import type { Navigate } from './leads';
import {
  describeCandidates, describePost, describeTrainingOffer, type Candidate, type PostPerson, type TrainingOffer,
} from './operatorContent';

export interface OperatorPanel {
  /** Wer das Gebäude führt, mit den Knöpfen zum Ändern. */
  readonly post: HTMLElement;
  /** Auswahl eines neuen Betreibers. */
  readonly choice: HTMLElement;
  /** Die Auswahl ist offen. */
  readonly isChoosing: boolean;
  /** Liefert, ob dieses Gebäude einen Posten hat. */
  show(building: BuildingState): boolean;
  /** Schließt die Auswahl. */
  reset(): void;
}

interface Lines<T> { readonly element: HTMLElement; show(items: readonly T[]): void }

/** Knöpfe je Eintrag. Vorhandene behalten ihren Platz, damit unter dem Zeiger nichts springt. */
function createButtons<T>(className: string, keyOf: (item: T) => number | string, create: (item: T) => {
  button: HTMLButtonElement; show(item: T): void;
}): Lines<T> {
  const element = el('div', className);
  const lines = new Map<number | string, { button: HTMLButtonElement; show(item: T): void }>();
  return {
    element,
    show(items) {
      const keys = new Set(items.map(keyOf));
      for (const [key, { button }] of lines) {
        if (keys.has(key)) continue;
        button.remove();
        lines.delete(key);
      }
      for (const item of items) {
        const known = lines.get(keyOf(item));
        const line = known ?? create(item);
        if (!known) {
          lines.set(keyOf(item), line);
          element.append(line.button);
        }
        line.show(item);
      }
    },
  };
}

/** Betreiber ansehen, ersetzen, zuweisen und abziehen. */
export function createOperatorPanel(
  game: GameController, feedback: Feedback, navigate: Navigate, onChange: () => void,
): OperatorPanel {
  let current: BuildingState | null = null;
  let choosing = false;

  const setChoosing = (next: boolean): void => {
    choosing = next;
    onChange();
  };
  const assign = (who: Trainee, control: HTMLElement): void => {
    if (current && feedback.accept(game.assignOperator(current.id, who), control)) setChoosing(false);
  };

  /** Name als Sprung zum Bürger, darunter, was er gerade tut. */
  const createPerson = (className: string): { element: HTMLElement; show(person: PostPerson): void } => {
    const element = el('div', `hud-person ${className}`);
    const name = el('button', 'hud-link');
    name.type = 'button';
    setTip(name, 'Auswählen und hinspringen');
    const state = el('small');
    let id = -1;
    name.addEventListener('click', () => {
      const citizen = game.state.citizens.find((entry) => entry.id === id);
      if (!citizen) return;
      game.select({ kind: 'citizen', id });
      game.camera.focus({ x: citizen.x, y: citizen.y });
    });
    element.append(name, state);
    return {
      element,
      show(person) {
        ({ id } = person);
        setText(name, person.name);
        setText(state, person.state);
      },
    };
  };

  const holder = createPerson('hud-holder');
  const vacancy = el('p', 'hud-vacancy', 'Niemand eingeteilt');
  const hint = el('p', 'hud-hint');
  const successor = createPerson('hud-successor');
  const caption = el('span', 'hud-hint', 'Übernimmt nach der Schule:');
  successor.element.prepend(caption);
  const bar = createBar();
  let successorId = -1;
  const cancel = iconButton('close', 'Ausbildung abbrechen', () => {
    if (feedback.accept(game.cancelTraining(successorId), cancel)) onChange();
  });
  successor.element.append(cancel, bar.element);

  const change = textButton('swap', 'Ersetzen', 'hud-quiet hud-change', () => setChoosing(!choosing));
  const changeText = change.querySelector('span') ?? change;
  const withdraw = textButton('close', 'Abziehen', 'hud-quiet', () => {
    if (current && feedback.accept(game.assignOperator(current.id, null), withdraw)) setChoosing(false);
  });
  let locked: TechId | null = null;
  const learn = textButton('lock', 'Zur Forschung', 'hud-wide', () => { if (locked) navigate({ to: 'research', tech: locked }); });
  const buttons = el('div', 'hud-post-actions');
  buttons.append(learn, change, withdraw);

  const matching = createButtons<Candidate>('hud-jobs', ({ id }) => id, ({ id }) => {
    const button = el('button', 'hud-job hud-candidate');
    button.type = 'button';
    const name = el('strong');
    const doing = el('small');
    button.append(name, doing);
    button.addEventListener('click', () => assign({ ids: [id] }, button));
    return {
      button,
      show(candidate) {
        setText(name, candidate.name);
        setText(doing, candidate.doing);
        setTip(button, `${candidate.name} einteilen`);
      },
    };
  });
  const nobody = el('p', 'hud-hint');
  const ready = part('', 'hud-part-ready', matching.element, nobody);
  const readyTitle = ready.querySelector<HTMLElement>('.hud-heading') ?? ready;

  type Source = TrainingOffer['sources'][number];
  const sources = createButtons<Source>('hud-sources', ({ profession }) => profession, ({ profession, name }) => {
    const button = el('button', 'hud-chip');
    button.type = 'button';
    const count = el('b');
    button.append(name, ' ', count);
    button.addEventListener('click', () => assign({ from: profession }, button));
    setTip(button, `Einen ${name} ausbilden und einsetzen`);
    return {
      button,
      show(source) {
        setText(count, String(source.count));
        setAttr(button, 'aria-label', `${name}, ${source.count} verfügbar`);
      },
    };
  });
  const terms = el('p', 'hud-hint');
  const training = part('Ausbilden und einsetzen', 'hud-part-novices', terms, sources.element);

  const choice = el('div', 'hud-part hud-choice');
  choice.append(ready, training);
  const post = part('Betreiber', 'hud-part-post', holder.element, vacancy, hint, buttons, successor.element);

  const showChoice = (building: BuildingState, profession: ProfessionId): void => {
    const candidates = describeCandidates(game.state, building);
    const offer = describeTrainingOffer(game.state, building);
    const { name } = PROFESSIONS[profession];
    // Wer nur Leute mit eigenem Posten hat, bildet besser jemand Neuen aus.
    const first = candidates.length > 0 && candidates.every(({ isPosted }) => isPosted) ? training : ready;
    if (choice.firstElementChild !== first) choice.prepend(first);
    setText(readyTitle, `${name} im Dorf`);
    matching.show(candidates);
    setHidden(nobody, candidates.length > 0);
    setText(nobody, building.operatorId === null ? `Noch gibt es keinen ${asObject(profession)}.` : `Es gibt keinen weiteren ${asObject(profession)}.`);
    setText(terms, offer?.terms ?? '');
    terms.classList.toggle('is-short', offer?.short ?? false);
    sources.show(offer?.sources ?? []);
  };

  return {
    post,
    choice,
    get isChoosing() { return choosing; },
    reset() { choosing = false; },
    show(building) {
      current = building;
      const model = describePost(game.state, building);
      if (!model) {
        choosing = false;
        return false;
      }
      const person = model.holder;
      const { name } = PROFESSIONS[model.profession];
      setHidden(holder.element, !person);
      setHidden(vacancy, person !== null);
      setHidden(hint, person !== null || choosing || model.successor !== null);
      if (person) holder.show(person);
      setText(hint, model.hint);
      setHidden(successor.element, !model.successor);
      if (model.successor) {
        successorId = model.successor.id;
        successor.show(model.successor);
        bar.set(model.successor.progress);
      }
      ({ locked } = model);
      setHidden(learn, locked === null || person !== null || choosing);
      if (locked) setTip(learn, `${TECHNOLOGIES[locked].name} erforschen`);
      setText(changeText, choosing ? 'Zurück' : person ? 'Ersetzen' : 'Zuweisen');
      setPressed(change, choosing);
      setTip(change, choosing ? 'Auswahl schließen' : person ? 'Jemand anderen einteilen' : `Einen ${name} einteilen`);
      change.classList.toggle('hud-wide', !person && !choosing && locked === null);
      setHidden(withdraw, !person || choosing);
      setTip(withdraw, person ? `${person.name} vom Posten nehmen` : '');
      setTipFacts(withdraw, ['Ohne Betreiber ruht die Arbeit hier.']);
      if (choosing) showChoice(building, model.profession);
      return true;
    },
  };
}
