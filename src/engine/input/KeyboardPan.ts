import type { Camera } from '../Camera';

const DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
};
const ZOOM_STEP = 1.2;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** WASD und Pfeiltasten schieben, Plus und Minus zoomen. Alle anderen Tasten gehören dem HUD. */
export class KeyboardPan {
  private readonly held = new Set<string>();

  constructor(private readonly camera: Camera) {}

  down(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      // Solange Cmd gedrückt ist, meldet macOS kein Loslassen anderer Tasten. Sonst liefe die Karte weiter.
      this.release();
      return;
    }
    if (event.defaultPrevented || isTyping(event.target)) return;
    if (DIRECTIONS[event.code]) {
      event.preventDefault();
      this.held.add(event.code);
      this.apply();
    } else if (event.key === '+' || event.key === '=') this.camera.zoomBy(ZOOM_STEP);
    else if (event.key === '-' || event.key === '_') this.camera.zoomBy(1 / ZOOM_STEP);
  }

  up(event: KeyboardEvent): void {
    if (this.held.delete(event.code)) this.apply();
  }

  release(): void {
    this.held.clear();
    this.apply();
  }

  private apply(): void {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      const direction = DIRECTIONS[code];
      if (direction) { x += direction[0]; y += direction[1]; }
    }
    this.camera.setKeyPan(Math.sign(x), Math.sign(y));
  }
}
