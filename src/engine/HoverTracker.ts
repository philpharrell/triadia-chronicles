import type { PointerInfo, PointTarget } from '../core/contracts';
import type { ScreenPoint } from './input/screen';

const same = (a: PointTarget, b: PointTarget): boolean =>
  a.kind === 'tile' ? b.kind === 'tile' && a.x === b.x && a.y === b.y : a.kind === b.kind && 'id' in b && a.id === b.id;

/** Meldet das Ziel unter dem Zeiger nur, wenn sich Ziel oder Zeigerposition ändern. */
export class HoverTracker {
  private info: PointerInfo | null = null;

  get target(): PointTarget | null { return this.info?.target ?? null; }

  /** In einer neuen Welt sind alle Ids neu, das nächste Bild meldet deshalb auf jeden Fall. */
  reset(): void { this.info = null; }

  update(pointer: ScreenPoint | null, look: (at: ScreenPoint) => PointerInfo, report: (info: PointerInfo | null) => void): void {
    const before = this.info;
    if (!pointer) {
      this.info = null;
      if (before) report(null);
      return;
    }
    const info = look(pointer);
    if (before && before.x === info.x && before.y === info.y && same(before.target, info.target)) return;
    this.info = info;
    report(info);
  }
}
