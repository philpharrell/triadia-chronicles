import type { Camera } from '../Camera';
import { FlingTracker } from './FlingTracker';
import type { ScreenPoint } from './screen';

const DRAG_FROM = 12;
const TAP_TIME = 650;

/** Schlanker Ersatz für Touchgeräte: ein Finger schiebt, zwei zoomen, Tippen wählt. */
export class TouchInput {
  private readonly fingers = new Map<number, ScreenPoint>();
  private readonly fling = new FlingTracker();
  private start: { at: ScreenPoint; time: number } | null = null;
  private pinch = { x: 0, y: 0, distance: 0 };

  constructor(private readonly camera: Camera, private readonly onTap: (at: ScreenPoint) => void) {}

  get active(): boolean { return this.fingers.size > 0; }

  down(event: PointerEvent, at: ScreenPoint): void {
    this.fingers.set(event.pointerId, at);
    this.camera.halt();
    this.fling.clear();
    this.start = this.fingers.size === 1 ? { at, time: event.timeStamp } : null;
    this.pinch = this.measure();
  }

  move(event: PointerEvent, at: ScreenPoint): void {
    const before = this.fingers.get(event.pointerId);
    if (!before) return;
    if (this.fingers.size >= 2) {
      this.fingers.set(event.pointerId, at);
      this.zoom();
      return;
    }
    if (this.start) {
      if (Math.hypot(at.x - this.start.at.x, at.y - this.start.at.y) < DRAG_FROM) return;
      // Der Schwellenweg wird nicht nachgeholt, damit nichts springt.
      this.start = null;
    } else this.camera.panBy(at.x - before.x, at.y - before.y);
    this.fingers.set(event.pointerId, at);
    this.fling.add(event.timeStamp, at.x, at.y);
  }

  up(event: PointerEvent): void {
    const { start } = this;
    if (!this.remove(event.pointerId) || this.active) return;
    if (!start) this.fling.release(event.timeStamp, this.camera);
    else if (event.timeStamp - start.time < TAP_TIME) this.onTap(start.at);
  }

  lost(event: PointerEvent): void { this.remove(event.pointerId); }

  /** Verbleibende Finger ziehen von ihrer aktuellen Stelle weiter. */
  private remove(id: number): boolean {
    if (!this.fingers.delete(id)) return false;
    this.start = null;
    if (this.active) this.fling.clear();
    this.pinch = this.measure();
    return true;
  }

  private measure(): { x: number; y: number; distance: number } {
    const [a, b] = [...this.fingers.values()];
    if (!a || !b) return this.pinch;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  private zoom(): void {
    const before = this.pinch;
    this.pinch = this.measure();
    const { x, y, distance } = this.pinch;
    this.camera.panBy(x - before.x, y - before.y);
    if (before.distance > 0) this.camera.pinchAt(distance / before.distance, x, y);
  }
}
