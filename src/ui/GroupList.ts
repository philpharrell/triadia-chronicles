import type { CitizenState, GameController, ProfessionId } from '../core/contracts';
import { groupSelection } from '../core/selection';
import { PROFESSIONS } from '../data/professions';
import { el, setLabel } from './dom';

export interface GroupList {
  readonly element: HTMLElement;
  /** Zeigt die Mitglieder. Liefert, wie viele es davon noch gibt. */
  show(ids: readonly number[]): number;
}

/** Mitglieder einer Gruppe, nach Beruf geordnet. Ein Klick wählt den einzelnen Bürger. */
export function createGroupList(game: GameController): GroupList {
  const element = el('div', 'hud-group');
  let signature = '';

  const chip = (citizen: CitizenState): HTMLElement => {
    const button = el('button', 'hud-chip', citizen.name.split(' ')[0] ?? citizen.name);
    button.type = 'button';
    setLabel(button, `${citizen.name} einzeln auswählen`);
    button.addEventListener('click', () => game.select({ kind: 'citizen', id: citizen.id }));
    return button;
  };

  const build = (members: readonly CitizenState[]): void => {
    const byProfession = new Map<ProfessionId, CitizenState[]>();
    for (const member of members) {
      const list = byProfession.get(member.profession) ?? [];
      list.push(member);
      byProfession.set(member.profession, list);
    }
    const groups = [...byProfession].sort(([, a], [, b]) => b.length - a.length);
    element.replaceChildren(...groups.map(([profession, list]) => {
      const row = el('div', 'hud-group-row');
      const label = el('span', 'hud-group-label', PROFESSIONS[profession].name);
      label.prepend(el('b', '', String(list.length)), ' ');
      row.append(label, ...list.map(chip));
      return row;
    }));
  };

  return {
    element,
    show(ids) {
      const wanted = new Set(ids);
      const members = game.state.citizens.filter(({ id }) => wanted.has(id));
      // Wer verschwunden ist, fällt aus der Gruppe. Die geänderte Auswahl ruft wieder hier an.
      if (members.length < ids.length) {
        game.select(groupSelection(members.map(({ id }) => id)));
        return members.length;
      }
      const next = members.map(({ id, name, profession }) => `${id}:${name}:${profession}`).join();
      if (next !== signature) build(members);
      signature = next;
      return members.length;
    },
  };
}
