import type { ResearchState, TechId } from '../core/contracts';
import { TECHNOLOGIES } from '../data/technologies';

export const TECH_COUNT = Object.keys(TECHNOLOGIES).length;

/** Die Technologie samt allen fehlenden Voraussetzungen, jede nach dem, worauf sie aufbaut. */
export function pathTo(tech: TechId, known: readonly TechId[]): TechId[] {
  const path: TechId[] = [];
  const visit = (id: TechId): void => {
    if (known.includes(id) || path.includes(id)) return;
    TECHNOLOGIES[id].requires.forEach(visit);
    path.push(id);
  };
  visit(tech);
  return path;
}

export function enqueue({ known, queue }: ResearchState, tech: TechId, first: boolean): void {
  const path = pathTo(tech, known);
  if (first) queue.splice(0, queue.length, ...path, ...queue.filter((id) => !path.includes(id)));
  else queue.push(...path.filter((id) => !queue.includes(id)));
}

/** Nimmt auch alles heraus, was in der Warteschlange darauf aufbaut. */
export function dequeue({ known, queue }: ResearchState, tech: TechId): void {
  const rest = queue.filter((id) => id !== tech && !pathTo(id, known).includes(tech));
  queue.splice(0, queue.length, ...rest);
}
