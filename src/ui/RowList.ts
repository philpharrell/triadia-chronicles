import type { GameController } from '../core/contracts';
import { targetPosition } from '../core/selection';
import type { Row } from './buildingContent';
import { el, setAttr, setHidden, setText, setTip } from './dom';

export interface RowList {
  readonly element: HTMLElement;
  show(rows: readonly Row[]): void;
}

interface Line { row: HTMLElement; label: HTMLElement; plain: HTMLElement; jump: HTMLButtonElement; target: Row['target'] }

/** Zeilen aus Bezeichnung und Wert. Werte mit Ziel sind Knöpfe, die dorthin springen. */
export function createRowList(game: GameController): RowList {
  const element = el('dl', 'hud-rows');
  const lines: Line[] = [];

  const lineAt = (index: number): Line => {
    const existing = lines[index];
    if (existing) return existing;
    const value = el('dd');
    const line: Line = {
      row: el('div'), label: el('dt'), plain: el('span'), jump: el('button', 'hud-link'), target: undefined,
    };
    line.jump.type = 'button';
    setTip(line.jump, 'Auswählen und hinspringen');
    line.jump.addEventListener('click', () => {
      const { target } = line;
      const place = target && targetPosition(game.state, target);
      if (!target || !place) return;
      game.select(target);
      game.camera.focus({ x: place.x, y: place.y });
    });
    value.append(line.plain, line.jump);
    line.row.append(line.label, value);
    element.append(line.row);
    lines.push(line);
    return line;
  };

  return {
    element,
    show(rows) {
      rows.forEach(({ label, value, target, isSum = false }, index) => {
        const line = lineAt(index);
        setAttr(line.row, 'data-sum', String(isSum));
        line.target = target;
        setText(line.label, label);
        setText(target ? line.jump : line.plain, value);
        setHidden(line.jump, !target);
        setHidden(line.plain, target !== undefined);
      });
      lines.forEach(({ row }, index) => setHidden(row, index >= rows.length));
    },
  };
}
