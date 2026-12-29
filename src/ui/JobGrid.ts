import type { GameController, ProfessionId, Trainee } from '../core/contracts';
import { activeView } from './cityView';
import { el, setAttr, setHidden, setText, setTip, setTipFacts } from './dom';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import type { Navigate } from './leads';
import { describeJob, TRAINABLE } from './trainingContent';

export interface JobGrid {
  readonly element: HTMLElement;
  show(who: Trainee): void;
}

/** Alle erlernbaren Berufe mit Preis, Dauer und Anzahl. Ein Klick schickt die Gemeinten in die Schule. */
export function createJobGrid(game: GameController, feedback: Feedback, navigate: Navigate, onAccepted: () => void): JobGrid {
  const element = el('div', 'hud-jobs');
  let trainee: Trainee = { from: 'carrier' };

  const createJob = (target: ProfessionId): (() => void) => {
    const button = el('button', 'hud-job');
    button.type = 'button';
    const name = el('strong');
    const count = el('span', 'hud-count');
    const price = el('small');
    const lock = icon('lock');
    button.append(name, count, lock, price);
    button.addEventListener('click', () => {
      const { locked } = describeJob(activeView(game), trainee, target);
      if (locked) navigate({ to: 'research', tech: locked });
      else if (feedback.accept(game.train(game.city.id, trainee, target), button)) onAccepted();
    });
    element.append(button);
    return () => {
      const offer = describeJob(activeView(game), trainee, target);
      setText(name, offer.name);
      setText(count, offer.count);
      setHidden(count, offer.locked !== null);
      setText(price, offer.price);
      setAttr(button, 'aria-disabled', String(offer.dim));
      setAttr(button, 'aria-label', offer.locked ? `${offer.name}: ${offer.price}. ${offer.facts.join(' ')}`
        : `${offer.name}, ${offer.price}, schon ${offer.count} im Dorf. ${offer.facts.join(' ')}`);
      setTip(button, offer.name);
      setAttr(button, 'data-locked', String(offer.locked !== null));
      setTipFacts(button, offer.facts, offer.locked ? 'Klick: zur Forschung' : '');
    };
  };
  const jobs = TRAINABLE.map(createJob);
  return {
    element,
    show(who) {
      trainee = who;
      for (const refresh of jobs) refresh();
    },
  };
}
