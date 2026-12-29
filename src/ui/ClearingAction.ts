import { canClear, isMarked } from '../core/clearing';
import { Fog, type GameController, type ResourceNode } from '../core/contracts';
import { clearFacts, clearingAnswer, clearLabel, missingClearer } from './clearingContent';
import { setHidden, setText, setTip, setTipFacts, textButton } from './dom';
import type { Feedback } from './Feedback';
import { fogAt } from './fogView';
import { icon } from './icons';
import { REFUSALS } from './messages';

/** Baum oder Felsen, den der Spieler gerade sieht und wegräumen lassen kann. */
export function clearableNode(game: GameController, nodeId: number): ResourceNode | null {
  const node = game.state.map.nodes.get(nodeId);
  return node && canClear(node) && fogAt(game.state, node) !== Fog.Hidden ? node : null;
}

/** Merkt vor oder nimmt es zurück und liefert die Antwort für den Spieler. */
export function toggleClearing(game: GameController, node: ResourceNode): { ok: boolean; text: string | null } {
  const wanted = !isMarked(game.state, game.realm, node.id);
  const result = game.setClearing([node.id], wanted);
  if (!result.ok) return { ok: false, text: REFUSALS[result.reason] };
  // Der Knopf und das Schild auf der Karte zeigen schon, dass es geklappt hat.
  return { ok: true, text: wanted && missingClearer(game.state, [node]) ? clearingAnswer(game.state, [node]) : null };
}

/** Knopf im Auswahlmenü eines Baums oder Felsens. */
export function createClearingAction(game: GameController, feedback: Feedback, onChange: () => void): { button: HTMLElement; show(): void } {
  const chosen = (): ResourceNode | null => (game.selection?.kind === 'node' ? clearableNode(game, game.selection.id) : null);
  const button = textButton('fell', '', 'hud-quiet', () => {
    const node = chosen();
    if (!node) return;
    const { ok, text } = toggleClearing(game, node);
    if (text) feedback.atControl(button, text, ok ? 'info' : 'warn');
    else feedback.hide();
    onChange();
  });
  const label = button.querySelector('span') ?? button;
  let sign = '';
  return {
    button,
    show() {
      const node = chosen();
      setHidden(button, node === null);
      if (!node) return;
      const marked = isMarked(game.state, game.realm, node.id);
      setText(label, clearLabel(node, marked));
      setTip(button, clearLabel(node, marked));
      setTipFacts(button, marked ? [] : clearFacts(node));
      const next = marked ? 'close' : node.good === 'wood' ? 'fell' : 'quarry';
      if (next === sign) return;
      sign = next;
      button.firstElementChild?.replaceWith(icon(next));
    },
  };
}
