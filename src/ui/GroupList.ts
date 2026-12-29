import type { CrowdKind, GameController, SimState } from '../core/contracts';
import { groupSelection } from '../core/selection';
import { PROFESSIONS } from '../data/professions';
import { unitDef } from '../data/units';
import { el, setAttr, setLabel, setTipFacts } from './dom';
import { formatPercent } from './format';
import { describeStar } from './unitContent';

/** Unter diesem Anteil Leben gilt eine Einheit als schwer verwundet. */
const BADLY_HURT = 0.5;

export interface GroupList {
  readonly element: HTMLElement;
  /** Zeigt die Mitglieder. Liefert, wie viele es davon noch gibt. */
  show(kind: CrowdKind, ids: readonly number[]): number;
}

interface Member { id: number; name: string; role: string; facts: string; isHurt: boolean }

function membersOf({ citizens, units }: SimState, kind: CrowdKind, ids: readonly number[]): Member[] {
  const wanted = new Set(ids);
  if (kind === 'citizen') {
    return citizens.filter(({ id }) => wanted.has(id))
      .map(({ id, name, profession }) => ({ id, name, role: PROFESSIONS[profession].name, facts: '', isHurt: false }));
  }
  return units.filter(({ id }) => wanted.has(id)).map((unit) => {
    const health = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
    return {
      id: unit.id, name: unit.name, role: unitDef(unit.unitId).name, isHurt: health < BADLY_HURT,
      facts: `Leben: ${formatPercent(health)}\n${describeStar(unit)}`,
    };
  });
}

/** Mitglieder einer Gruppe, nach Beruf oder Art geordnet. Ein Klick wählt genau dieses. */
export function createGroupList(game: GameController): GroupList {
  const element = el('div', 'hud-group');
  let signature = '';
  const chips = new Map<number, HTMLButtonElement>();

  const createChip = (kind: CrowdKind, { id, name }: Member): HTMLElement => {
    const button = el('button', 'hud-chip', name.split(' ')[0] ?? name);
    button.type = 'button';
    setLabel(button, `${name} einzeln auswählen`);
    button.addEventListener('click', () => game.select({ kind, id }));
    chips.set(id, button);
    return button;
  };

  const build = (kind: CrowdKind, members: readonly Member[]): void => {
    chips.clear();
    const byRole = new Map<string, Member[]>();
    for (const member of members) byRole.set(member.role, [...(byRole.get(member.role) ?? []), member]);
    const groups = [...byRole].sort(([, a], [, b]) => b.length - a.length);
    element.replaceChildren(...groups.map(([role, list]) => {
      const row = el('div', 'hud-group-row');
      const label = el('span', 'hud-group-label', role);
      label.prepend(el('b', '', String(list.length)), ' ');
      row.append(label, ...list.map((member) => createChip(kind, member)));
      return row;
    }));
  };

  return {
    element,
    show(kind, ids) {
      const members = membersOf(game.state, kind, ids);
      // Wer verschwunden ist, fällt aus der Gruppe. Die geänderte Auswahl ruft wieder hier an.
      if (members.length < ids.length) {
        game.select(groupSelection(kind, members.map(({ id }) => id)));
        return members.length;
      }
      const next = members.map(({ id, name, role }) => `${id}:${name}:${role}`).join();
      if (next !== signature) build(kind, members);
      signature = next;
      for (const { id, facts, isHurt } of members) {
        const chip = chips.get(id);
        if (!chip) continue;
        setAttr(chip, 'data-hurt', String(isHurt));
        setTipFacts(chip, facts ? facts.split('\n') : []);
      }
      return members.length;
    },
  };
}
