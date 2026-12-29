/** Worte rund um das gezielte Fällen von Bäumen und Abbauen von Felsen. */
import type { ProfessionId, ResourceNode, SimState } from '../core/contracts';
import { clearerOf, isMarked } from '../core/clearing';
import { citiesOf, playerRealm } from '../core/realm';
import { PROFESSIONS } from '../data/professions';

type Kind = Pick<ResourceNode, 'good'>;

const isTree = ({ good }: Kind): boolean => good === 'wood';
const nameOf = (node: Kind): string => PROFESSIONS[clearerOf(node)].name;

export const clearLabel = (node: Kind, marked: boolean): string => (
  marked ? 'Doch stehen lassen' : isTree(node) ? 'Baum fällen' : 'Felsen abbauen'
);

export const clearFacts = (node: Kind): readonly string[] => (isTree(node)
  ? [`Ein ${nameOf(node)} fällt genau diesen Baum als Nächstes ganz.`, 'Ist das Lager voll, geht das Holz dabei verloren.']
  : [`Ein ${nameOf(node)} baut genau diesen Felsen als Nächstes ganz ab.`, 'Ist das Lager voll, geht der Stein dabei verloren.']);

export const markedNote = (node: Kind): string => (isTree(node) ? 'Vorgemerkt: Dieser Baum wird gefällt.' : 'Vorgemerkt: Dieser Felsen wird abgebaut.');

/** „3 Bäume“, „1 Felsen“, „2 Bäume und 1 Felsen“. */
export function countNodes(nodes: readonly Kind[]): string {
  const trees = nodes.filter(isTree).length;
  const rocks = nodes.length - trees;
  return [trees > 0 ? `${trees} ${trees === 1 ? 'Baum' : 'Bäume'}` : '', rocks > 0 ? `${rocks} Felsen` : ''].filter(Boolean).join(' und ');
}

/** Beruf, den in der zuständigen Stadt noch niemand hat, sonst null. */
export function missingClearer(state: SimState, nodes: readonly ResourceNode[]): ProfessionId | null {
  for (const node of nodes) {
    const city = citiesOf(state, playerRealm(state).id).find(({ clearing }) => clearing.includes(node.id));
    if (city && !state.citizens.some(({ cityId, profession }) => cityId === city.id && profession === clearerOf(node))) return clearerOf(node);
  }
  return null;
}

/** Antwort direkt nach dem Vormerken. */
export function clearingAnswer(state: SimState, nodes: readonly ResourceNode[]): string {
  const missing = missingClearer(state, nodes);
  return `Vorgemerkt: ${countNodes(nodes)}. ${missing
    ? `Dafür fehlt dir noch ein ${PROFESSIONS[missing].name}.`
    : 'Danach ist der Platz frei.'}`;
}

/** Hinweis im Baumodus, wenn nur Bäume oder Felsen im Weg stehen. */
export function clearingHint(state: SimState, nodes: readonly ResourceNode[], touch: boolean): string {
  const open = nodes.filter(({ id }) => !isMarked(state, playerRealm(state), id));
  if (open.length === 0) return `Hier wird gerade Platz gemacht. Noch im Weg: ${countNodes(nodes)}.`;
  const verb = open.length === 1 ? 'steht' : 'stehen';
  const them = open.length === 1 ? 'ihn' : 'sie';
  return `${countNodes(open)} ${verb} im Weg. ${touch ? `Noch einmal antippen lässt ${them}` : `Ein Klick lässt ${them}`} wegräumen.`;
}
