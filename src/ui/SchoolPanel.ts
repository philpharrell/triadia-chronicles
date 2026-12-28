import type { BuildingState, GameController, ProfessionId } from '../core/contracts';
import { PROFESSIONS } from '../data/professions';
import { activeView } from './cityView';
import { createBar, el, iconButton, part, setAttr, setHidden, setPressed, setText, setTip } from './dom';
import type { Feedback } from './Feedback';
import { createJobGrid } from './JobGrid';
import type { Navigate } from './leads';
import { availableByProfession, describeQueue, TRAINABLE, type QueueEntry } from './trainingContent';

export interface SchoolPanel {
  readonly queue: HTMLElement;
  readonly training: HTMLElement;
  show(school: BuildingState): void;
}

/** Links die Warteschlange, rechts: wer lernt und welchen Beruf. */
export function createSchoolPanel(game: GameController, feedback: Feedback, navigate: Navigate): SchoolPanel {
  let current: BuildingState | null = null;
  let source: ProfessionId = 'carrier';

  const refresh = (): void => { if (current) show(current); };
  const jobs = createJobGrid(game, feedback, navigate, refresh);

  const sources = el('div', 'hud-sources');
  sources.setAttribute('role', 'group');
  sources.setAttribute('aria-label', 'Wer soll lernen?');
  const chips = TRAINABLE.map((id) => {
    const chip = el('button', 'hud-chip');
    chip.type = 'button';
    const count = el('b');
    chip.append(PROFESSIONS[id].name, ' ', count);
    chip.addEventListener('click', () => {
      source = id;
      refresh();
    });
    sources.append(chip);
    return { id, chip, count };
  });

  const list = el('ol', 'hud-queue');
  const empty = el('p', 'hud-hint', 'Niemand lernt gerade. Wähle einen Beruf aus.');
  const lines = new Map<number, { element: HTMLElement; show(entry: QueueEntry): void }>();
  const createLine = ({ citizenId }: QueueEntry): { element: HTMLElement; show(entry: QueueEntry): void } => {
    const element = el('li');
    const name = el('button', 'hud-link');
    name.type = 'button';
    setTip(name, 'Bürger auswählen');
    name.addEventListener('click', () => game.select({ kind: 'citizen', id: citizenId }));
    const state = el('span', 'hud-queue-state');
    const target = el('small');
    const bar = createBar();
    const cancel = iconButton('close', 'Ausbildung abbrechen', () => {
      if (feedback.accept(game.cancelTraining(citizenId), cancel)) refresh();
    });
    element.append(name, state, cancel, target, bar.element);
    return {
      element,
      show(entry) {
        setText(name, entry.name);
        setText(state, entry.state);
        setHidden(state, !entry.isLearning);
        setText(target, `wird ${entry.target}${entry.post && ` ${entry.post}`}${entry.isLearning ? '' : `, ${entry.state}`}`);
        bar.set(entry.progress);
      },
    };
  };

  const show = (school: BuildingState): void => {
    if (current?.id !== school.id) source = 'carrier';
    current = school;
    const available = availableByProfession(activeView(game));
    if (source !== 'carrier' && !available.get(source)) source = 'carrier';
    for (const { id, chip, count } of chips) {
      const amount = available.get(id) ?? 0;
      setHidden(chip, amount === 0 && id !== 'carrier');
      setText(count, String(amount));
      setPressed(chip, id === source);
      setAttr(chip, 'aria-label', `${PROFESSIONS[id].name}, ${amount} verfügbar`);
    }
    jobs.show({ from: source });

    const entries = describeQueue(game.state, school.id);
    for (const [id, line] of lines) {
      if (entries.some(({ citizenId }) => citizenId === id)) continue;
      line.element.remove();
      lines.delete(id);
    }
    entries.forEach((entry, index) => {
      const line = lines.get(entry.citizenId) ?? createLine(entry);
      lines.set(entry.citizenId, line);
      line.show(entry);
      if (list.children[index] !== line.element) list.insertBefore(line.element, list.children[index] ?? null);
    });
    setHidden(empty, entries.length > 0);
    setHidden(list, entries.length === 0);
  };

  return {
    queue: part('Warteschlange', 'hud-part-queue', empty, list),
    training: part('Wer lernt welchen Beruf?', 'hud-part-training', sources, jobs.element),
    show,
  };
}
