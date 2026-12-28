import type { GameController } from '../core/contracts';
import { foreignRealm } from '../core/orders';
import { isOwnUnit, selectedUnits } from '../core/selection';
import { setHidden, setPressed, setText, setTip, setTipFacts, textButton } from './dom';
import type { Navigate } from './leads';

/** Knöpfe des Auswahlmenüs für Truppen und für alles, was Nachbarn gehört. */
export interface UnitActions {
  readonly buttons: readonly HTMLElement[];
  /** Der nächste Klick auf die Karte setzt das Ziel der Patrouille. */
  readonly isPatrolling: boolean;
  show(): void;
  destroy(): void;
}

export function createUnitActions(game: GameController, navigate: Navigate, onChange: () => void): UnitActions {
  let patrolling = false;
  const patrol = textButton('patrol', 'Patrouille', 'hud-quiet', () => {
    if (patrolling) game.cancelPatrol();
    else game.startPatrol();
  });
  const patrolText = patrol.querySelector('span') ?? patrol;
  setTip(patrol, 'Hin und her gehen', 'patrol');
  setTipFacts(patrol, ['Klicke danach auf ein Ziel. Die Einheiten pendeln zwischen hier und dort und greifen Feinde an, die sie treffen.']);
  const stop = textButton('stop', 'Anhalten', 'hud-quiet', () => game.stopUnits());
  setTip(stop, 'Befehl abbrechen', 'halt');
  setTipFacts(stop, ['Die Einheiten bleiben stehen und verteidigen sich nur noch.']);
  const relations = textButton('neighbours', 'Verhältnis ansehen', 'hud-quiet', () => navigate({ to: 'neighbours' }));
  setTip(relations, 'Nachbarvölker', 'neighbours');

  const off = game.on('patrolChanged', ({ active }) => {
    patrolling = active;
    onChange();
  });
  return {
    buttons: [patrol, stop, relations],
    get isPatrolling() { return patrolling; },
    show() {
      const { selection, state } = game;
      const own = selectedUnits(selection).some((id) => isOwnUnit(state, id));
      const isForeign = (selection?.kind === 'unit' || selection?.kind === 'building') && foreignRealm(state, selection) !== null;
      setHidden(patrol, !own);
      setHidden(stop, !own);
      setHidden(relations, !isForeign);
      setPressed(patrol, patrolling);
      setText(patrolText, patrolling ? 'Doch nicht' : 'Patrouille');
    },
    destroy: off,
  };
}
