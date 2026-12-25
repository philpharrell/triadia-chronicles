import type { Camera } from '../Camera';
import type { ScreenPoint } from './screen';
import { IS_MAC } from './screen';
import { wheelNotches, wheelSource } from './wheelSource';

/** Nur Safari kennt diese Ereignisse für Zwei-Finger-Zoom auf dem Trackpad. */
export interface GestureEvent extends UIEvent { scale: number; clientX: number; clientY: number }

const IS_SAFARI = 'GestureEvent' in window;
/** Nach so viel Ruhe in Millisekunden beginnt eine neue Bewegung. */
const PAUSE = 200;
/** So lange wartet ein mehrdeutiger Anfang: Ein Trackpad meldet sich im nächsten Bild wieder, eine Raste nicht. */
const DOUBT = 45;
const ZOOM_PER_NOTCH = 1.16;

/** Mausrad zoomt am Zeiger, zwei Finger auf dem Trackpad schieben, Pinch zoomt. */
export class WheelInput {
  private lastTime = -Infinity;
  private fromMouse = false;
  private gestureScale = 1;
  private doubtful: { event: WheelEvent; at: ScreenPoint; timer: number } | null = null;

  constructor(private readonly camera: Camera) {}

  wheel(event: WheelEvent, at: ScreenPoint): void {
    // Chrome meldet Pinch als Rad mit gedrückter Ctrl-Taste.
    if (event.ctrlKey) {
      this.camera.halt();
      this.camera.pinchAt(Math.exp(-Math.max(-40, Math.min(40, event.deltaY)) * 0.011), at.x, at.y);
      return;
    }
    const source = wheelSource(event, IS_SAFARI, IS_MAC);
    const begins = event.timeStamp - this.lastTime > PAUSE;
    this.lastTime = event.timeStamp;
    if (source === 'unclear' && begins) {
      this.doubtful = { event, at, timer: window.setTimeout(() => this.settle(true), DOUBT) };
      return;
    }
    // Eindeutige Ereignisse entscheiden jederzeit, mehrdeutige folgen der laufenden Bewegung.
    if (source !== 'unclear') this.fromMouse = source === 'mouse';
    this.settle(source !== 'trackpad');
    this.apply(event, at);
  }

  gestureStart(): void { this.gestureScale = 1; }

  gestureChange(event: GestureEvent, { x, y }: ScreenPoint): void {
    if (!(event.scale > 0)) return;
    this.camera.halt();
    this.camera.pinchAt(event.scale / this.gestureScale, x, y);
    this.gestureScale = event.scale;
  }

  destroy(): void {
    if (this.doubtful) window.clearTimeout(this.doubtful.timer);
    this.doubtful = null;
  }

  /** Holt den zurückgehaltenen Anfang nach, sobald feststeht, woher er kam. */
  private settle(fromMouse: boolean): void {
    const { doubtful } = this;
    if (!doubtful) return;
    this.destroy();
    this.fromMouse = fromMouse;
    this.apply(doubtful.event, doubtful.at);
  }

  private apply(event: WheelEvent, { x, y }: ScreenPoint): void {
    if (this.fromMouse && !event.shiftKey) {
      this.camera.zoomAt(ZOOM_PER_NOTCH ** -wheelNotches(event), x, y);
      return;
    }
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 400 : 1;
    this.camera.halt();
    this.camera.panBy(-event.deltaX * unit, -event.deltaY * unit);
  }
}
