import type { ScreenPoint } from './screen';

const STYLE = [
  'position:absolute', 'left:0', 'top:0', 'display:none', 'pointer-events:none', 'box-sizing:border-box',
  'border:1.5px solid #ffe3a0', 'border-radius:3px', 'background:rgba(255,219,132,0.16)',
  'box-shadow:0 0 0 1px rgba(64,36,20,0.55),inset 0 0 0 1px rgba(64,36,20,0.22)',
].join(';');

/** Auswahlrahmen in Bildschirmkoordinaten, als eigenes Element über der Zeichenfläche immer scharf. */
export class SelectionBox {
  private readonly element = document.createElement('div');

  constructor(host: HTMLElement) {
    this.element.style.cssText = STYLE;
    host.appendChild(this.element);
  }

  show(from: ScreenPoint, to: ScreenPoint): void {
    const { style } = this.element;
    const left = Math.round(Math.min(from.x, to.x));
    const top = Math.round(Math.min(from.y, to.y));
    style.transform = `translate(${left}px, ${top}px)`;
    style.width = `${Math.round(Math.max(from.x, to.x)) - left}px`;
    style.height = `${Math.round(Math.max(from.y, to.y)) - top}px`;
    style.display = 'block';
  }

  hide(): void { this.element.style.display = 'none'; }

  destroy(): void { this.element.remove(); }
}
