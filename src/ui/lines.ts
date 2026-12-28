import { el, setHidden } from './dom';

export interface Line<T> { element: HTMLElement; show(item: T): void }

/** Liste, die ihre Zeilen der Reihe nach wiederverwendet. So bleibt unter dem Zeiger dasselbe Element. */
export function createLines<T>(tag: 'ul' | 'ol' | 'div', className: string, create: () => Line<T>): {
  element: HTMLElement; show(items: readonly T[]): void;
} {
  const element = el(tag, className);
  const lines: Line<T>[] = [];
  return {
    element,
    show(items) {
      while (lines.length < items.length) {
        const line = create();
        element.append(line.element);
        lines.push(line);
      }
      lines.forEach((line, index) => {
        const item = items[index];
        setHidden(line.element, item === undefined);
        if (item !== undefined) line.show(item);
      });
    },
  };
}
