/** Worte für das Ende eines Spiels. */
import type { SimState } from '../core/contracts';
import { playerRealm } from '../core/realm';
import { NATIONS } from '../data/nations';
import { formatDuration } from './format';

export interface EndModel { title: string; text: string }

export function describeEnd(state: SimState, won: boolean): EndModel {
  const { name } = NATIONS[playerRealm(state).nation];
  const time = `Gespielt: ${formatDuration(state.clock.seconds)}.`;
  return won
    ? { title: 'Du hast gewonnen', text: `Kein Nachbarvolk hat noch eine Stadt. Das Tal gehört den ${name.replace(/er$/, 'ern')}. ${time}` }
    : { title: 'Dein letztes Dorf ist gefallen', text: `Ohne Rathaus gibt es keine Stadt mehr. In einer neuen Welt fängst du von vorn an. ${time}` };
}
