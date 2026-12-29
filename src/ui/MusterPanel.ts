import type { BuildingState, GameController } from '../core/contracts';
import { activeView } from './cityView';
import { createBar, el, iconButton, part, setAttr, setHidden, setText, setTip, setTipFacts } from './dom';
import type { Feedback } from './Feedback';
import { icon } from './icons';
import type { Navigate } from './leads';
import { createLines, type Line } from './lines';
import { describeMuster, describeRecruits, musterNote, type MusterEntry, type RecruitOffer } from './musterContent';

export interface MusterPanel {
  readonly queue: HTMLElement;
  readonly recruits: HTMLElement;
  show(building: BuildingState): void;
}

/** Kaserne, Tierfarm und Magierturm: links die Warteschlange, rechts alle Einheiten des eigenen Volkes. */
export function createMusterPanel(game: GameController, feedback: Feedback, navigate: Navigate): MusterPanel {
  let current: BuildingState | null = null;
  const refresh = (): void => { if (current) show(current); };

  const createEntry = (): Line<MusterEntry> => {
    const element = el('li');
    const name = el('strong');
    const state = el('span', 'hud-queue-state');
    const doing = el('small');
    const bar = createBar();
    let id = -1;
    const cancel = iconButton('close', 'Ausbildung abbrechen', () => {
      if (current && feedback.accept(game.cancelRecruit(current.id, id), cancel)) refresh();
    });
    setTipFacts(cancel, ['Gold und Waffen bekommst du zurück.']);
    element.append(name, state, cancel, doing, bar.element);
    return {
      element,
      show(entry) {
        ({ id } = entry);
        setText(name, entry.name);
        setText(state, entry.state);
        setHidden(state, !entry.isTraining);
        setText(doing, entry.isTraining ? 'wird ausgebildet' : entry.state);
        bar.set(entry.progress);
      },
    };
  };
  const entries = createLines('ol', 'hud-queue', createEntry);
  const empty = el('p', 'hud-hint', 'Niemand wird gerade ausgebildet. Wähle eine Einheit aus.');

  const createRecruit = (): Line<RecruitOffer> => {
    const button = el('button', 'hud-job hud-recruit');
    button.type = 'button';
    const name = el('strong');
    const role = el('small', 'hud-recruit-role');
    const gold = el('b');
    const goldPrice = el('span', 'hud-price');
    goldPrice.append(icon('gold'), gold);
    const weapons = el('b');
    const weaponPrice = el('span', 'hud-price');
    weaponPrice.append(icon('weapons'), weapons);
    const cost = el('span', 'hud-recruit-cost');
    cost.append(goldPrice, weaponPrice);
    const lockText = el('span');
    const lock = el('span', 'hud-recruit-lock');
    lock.append(icon('lock'), lockText);
    button.append(name, role, cost, lock);
    let offer: RecruitOffer | null = null;
    button.addEventListener('click', () => {
      if (!offer || !current) return;
      if (offer.locked) navigate({ to: 'research', tech: offer.locked });
      else if (feedback.accept(game.recruit(current.id, offer.id), button)) refresh();
    });
    return {
      element: button,
      show(next) {
        offer = next;
        const isShort = next.short.gold || next.short.weapons;
        setText(name, next.name);
        setText(role, next.role);
        setText(gold, String(next.gold));
        setText(weapons, String(next.weapons));
        setHidden(weaponPrice, next.weapons === 0);
        setAttr(goldPrice, 'data-short', String(next.short.gold));
        setAttr(weaponPrice, 'data-short', String(next.short.weapons));
        setText(lockText, next.lockText);
        setHidden(lock, next.locked === null);
        setHidden(cost, next.locked !== null);
        setAttr(button, 'aria-disabled', String(next.locked !== null || isShort));
        setAttr(button, 'aria-label', `${next.name}${next.lockText && `: ${next.lockText}`}. ${next.facts.join(' ')}`);
        setTip(button, next.name);
        setTipFacts(button, next.facts, next.locked ? 'Klick: zur Forschung' : isShort ? '' : 'Klick: ausbilden');
      },
    };
  };
  const offers = createLines('div', 'hud-jobs hud-recruits', createRecruit);
  const note = el('p', 'hud-hint hud-muster-note');

  const show = (building: BuildingState): void => {
    current = building;
    const view = activeView(game);
    const waiting = describeMuster(building);
    entries.show(waiting);
    setHidden(empty, waiting.length > 0);
    setHidden(entries.element, waiting.length === 0);
    offers.show(describeRecruits(view, building.type));
    const { text, isWarning } = musterNote(view, building);
    setText(note, text);
    note.classList.toggle('is-short', isWarning);
  };
  return {
    queue: part('In Ausbildung', 'hud-part-queue', empty, entries.element),
    recruits: part('Truppen ausbilden', 'hud-part-recruits', offers.element, note),
    show,
  };
}
