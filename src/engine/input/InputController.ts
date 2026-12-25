import type { Camera } from '../Camera';
import { KeyboardPan } from './KeyboardPan';
import type { MouseHandlers } from './MouseInput';
import { MouseInput } from './MouseInput';
import type { ScreenPoint } from './screen';
import { screenPoint } from './screen';
import { SelectionBox } from './SelectionBox';
import { TouchInput } from './TouchInput';
import type { GestureEvent } from './WheelInput';
import { WheelInput } from './WheelInput';

export interface InputHandlers extends MouseHandlers {
  onTap(at: ScreenPoint): void;
}

/** Nimmt alle Browserereignisse an und verteilt sie auf Maus, Trackpad, Tastatur und Touch. */
export class InputController {
  private readonly abort = new AbortController();
  private readonly box: SelectionBox;
  private readonly mouse: MouseInput;
  private readonly touch: TouchInput;
  private readonly wheel: WheelInput;
  private readonly keyboard: KeyboardPan;

  constructor(host: HTMLElement, private readonly canvas: HTMLElement, camera: Camera, handlers: InputHandlers) {
    this.box = new SelectionBox(host);
    this.mouse = new MouseInput(camera, this.box, handlers);
    this.touch = new TouchInput(camera, (at) => handlers.onTap(at));
    this.wheel = new WheelInput(camera);
    this.keyboard = new KeyboardPan(camera);
    canvas.style.touchAction = 'none';
    this.listenToPointers();
    this.listenToWheel();
    this.listenToKeys();
  }

  /** Mauszeiger über der Welt, null beim Ziehen, außerhalb und bei Touch. */
  get hover(): ScreenPoint | null { return this.touch.active ? null : this.mouse.hover; }

  get panning(): boolean { return this.mouse.panning; }

  setPlacing(placing: boolean): void { this.mouse.setPlacing(placing); }

  destroy(): void {
    this.abort.abort();
    this.wheel.destroy();
    this.box.destroy();
  }

  private at(event: { clientX: number; clientY: number }): ScreenPoint {
    return screenPoint(this.canvas, event);
  }

  private listenToPointers(): void {
    const { canvas, mouse, touch } = this;
    const active = { signal: this.abort.signal, passive: false } as const;
    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') {
        // Ohne preventDefault, damit das HUD den folgenden mousedown sieht und offene Menüs schließen kann.
        if (mouse.down(event, this.at(event))) canvas.setPointerCapture(event.pointerId);
        return;
      }
      event.preventDefault();
      mouse.leave();
      canvas.setPointerCapture(event.pointerId);
      touch.down(event, this.at(event));
    }, active);
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse') mouse.move(event, this.at(event));
      else touch.move(event, this.at(event));
    }, active);
    canvas.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'mouse') mouse.up(event, this.at(event));
      else touch.up(event);
    }, active);
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
      canvas.addEventListener(type, (event) => {
        if (event.pointerType === 'mouse') mouse.lost(event);
        else touch.lost(event);
      }, active);
    }
    canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') mouse.leave();
    }, active);
    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      // Langes Drücken auf Touchgeräten meldet ebenfalls contextmenu.
      const fromTouch = event instanceof PointerEvent && event.pointerType !== 'mouse' && event.pointerType !== '';
      if (!fromTouch && !touch.active) mouse.contextMenu(event.timeStamp, this.at(event));
    }, active);
    // iOS ignoriert touch-action stellenweise, deshalb zusätzlich hier unterbinden.
    canvas.addEventListener('touchmove', (event) => event.preventDefault(), active);
  }

  private listenToWheel(): void {
    const active = { signal: this.abort.signal, passive: false } as const;
    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheel.wheel(event, this.at(event));
    }, active);
    // Seitenzoom per Pinch auch über dem HUD verhindern.
    window.addEventListener('wheel', (event) => { if (event.ctrlKey) event.preventDefault(); }, active);
    document.addEventListener('gesturestart', (event) => {
      event.preventDefault();
      this.wheel.gestureStart();
    }, active);
    document.addEventListener('gesturechange', (event) => {
      event.preventDefault();
      // Auf dem iPhone kommen dieselben Finger schon als Zeiger an.
      if (!this.touch.active) this.wheel.gestureChange(event as GestureEvent, this.at(event as GestureEvent));
    }, active);
    document.addEventListener('gestureend', (event) => event.preventDefault(), active);
  }

  private listenToKeys(): void {
    const { signal } = this.abort;
    window.addEventListener('keydown', (event) => this.keyboard.down(event), { signal });
    window.addEventListener('keyup', (event) => this.keyboard.up(event), { signal });
    // Vor dem HUD: Escape schließt zuerst den offenen Rahmen und lässt die Auswahl stehen.
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.mouse.cancelBox()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { signal, capture: true });
    const release = (): void => {
      this.keyboard.release();
      this.mouse.abandon();
    };
    window.addEventListener('blur', release, { signal });
    document.addEventListener('visibilitychange', release, { signal });
  }
}
