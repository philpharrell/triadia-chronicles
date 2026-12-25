import type { GameController, ProfessionId, Trainee } from '../core/contracts';
import { el, setAttr, setText, setTip, setTipFacts } from './dom';
import type { Feedback } from './Feedback';
import { describeJob, TRAINABLE } from './trainingContent';

export interface JobGrid {
  readonly element: HTMLElement;
  show(who: Trainee): void;
}

/** Alle erlernbaren Berufe mit Preis, Dauer und Anzahl. Ein Klick schickt die Gemeinten in die Schule. */
export function createJobGrid(game: GameController, feedback: Feedback, onAccepted: () => void): JobGrid {
  const element = el('div', 'hud-jobs');
  let trainee: Trainee = { from: 'carrier' };

  const createJob = (target: ProfessionId): (() => void) => {
    const button = el('button', 'hud-job');
    button.type = 'button';
    const name = el('strong');
    const count = el('span', 'hud-count');
    const price = el('small');
    button.append(name, count, price);
    button.addEventListener('click', () => {
      if (feedback.accept(game.train(trainee, target), button)) onAccepted();
    });
    element.append(button);
    return () => {
      const offer = describeJob(game.state, trainee, target);
      setText(name, offer.name);
      setText(count, offer.count);
      setText(price, offer.price);
      setAttr(button, 'aria-disabled', String(offer.dim));
      setAttr(button, 'aria-label', `${offer.name}, ${offer.price}, schon ${offer.count} im Dorf. ${offer.facts.join(' ')}`);
      setTip(button, offer.name);
      setTipFacts(button, offer.facts);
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
