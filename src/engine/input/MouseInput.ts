import type { Camera } from '../Camera';
import { FlingTracker } from './FlingTracker';
import type { ScreenPoint } from './screen';
import { IS_MAC } from './screen';
import type { SelectionBox } from './SelectionBox';

/** Ab diesem Weg in Pixeln wird aus einem Klick ein Ziehen. */
const DRAG_FROM = 5;
const DOUBLE_CLICK = { time: 450, distance: 6 } as const;
/** Windows schickt contextmenu erst nach dem Loslassen, dann gehört es zum gerade beendeten Klick. */
const MENU_ECHO = 500;

export interface MouseHandlers {
  /** `repeated`: zweiter Klick eines Doppelklicks ohne Umschalt. */
  onClick(at: ScreenPoint, additive: boolean, repeated: boolean): void;
  onBox(from: ScreenPoint, to: ScreenPoint, additive: boolean): void;
  onContext(at: ScreenPoint): void;
}

/** `spent`: abgebrochen, wartet nur noch auf das Loslassen der Tasten. */
type Phase = 'press' | 'box' | 'pan' | 'spent';
type Role = 'select' | 'context' | 'pan';

interface Press {
  id: number;
  role: Role;
  buttons: number;
  phase: Phase;
  start: ScreenPoint;
  last: ScreenPoint;
  /** Der Browser hat zu diesem Druck schon contextmenu gemeldet. */
  menuSeen: boolean;
}

function roleOf({ button, ctrlKey }: PointerEvent): Role | null {
  if (button === 2 || (button === 0 && ctrlKey && IS_MAC)) return 'context';
  if (button === 1) return 'pan';
  return button === 0 ? 'select' : null;
}

/** Klassische Strategiesteuerung: links wählen und Rahmen ziehen, rechts Befehl, rechts oder Mitte ziehen schiebt. */
export class MouseInput {
  /** Baumodus: Links setzt nur, zieht keinen Rahmen und kennt keinen Doppelklick. */
  private placing = false;
  private press: Press | null = null;
  private pointer: ScreenPoint | null = null;
  private lastClick: { time: number; at: ScreenPoint } | null = null;
  private lastRelease = -Infinity;
  private readonly fling = new FlingTracker();

  constructor(private readonly camera: Camera, private readonly box: SelectionBox, private readonly handlers: MouseHandlers) {}

  /** Zeiger über der Welt, null beim Ziehen und außerhalb. */
  get hover(): ScreenPoint | null {
    return this.press && this.press.phase !== 'press' ? null : this.pointer;
  }

  get panning(): boolean { return this.press?.phase === 'pan'; }

  setPlacing(placing: boolean): void {
    if (placing && !this.placing) this.cancelBox();
    this.placing = placing;
  }

  /** Liefert true, wenn der Zeiger festgehalten werden soll. */
  down(event: PointerEvent, at: ScreenPoint): boolean {
    this.pointer = at;
    const role = roleOf(event);
    if (!role) return false;
    this.camera.halt();
    this.fling.clear();
    this.box.hide();
    this.press = { id: event.pointerId, role, buttons: event.buttons, phase: 'press', start: at, last: at, menuSeen: false };
    return true;
  }

  move(event: PointerEvent, at: ScreenPoint): void {
    this.pointer = at;
    const { press } = this;
    if (!press) return;
    if ((event.buttons & press.buttons) === 0) {
      // Die eigene Taste ist oben, obwohl noch eine andere gedrückt ist oder das Loslassen verloren ging.
      this.finish(press, event);
    } else if (event.button > -1 && press.phase !== 'pan') {
      // Eine zweite Taste bricht Rahmen oder Klick ab.
      this.spend(press);
    } else this.track(press, at, event.timeStamp);
  }

  up(event: PointerEvent, at: ScreenPoint): void {
    this.pointer = at;
    const { press } = this;
    if (press?.id !== event.pointerId) return;
    this.track(press, at, event.timeStamp);
    this.finish(press, event);
  }

  /** Der Browser hat den Zeiger entzogen. */
  lost(event: PointerEvent): void {
    const { press } = this;
    if (press?.id !== event.pointerId) return;
    this.reset(event.timeStamp);
    // Manche Browser beenden einen Ctrl-Klick nach contextmenu so, ohne das Loslassen zu melden.
    if (press.role === 'context' && press.phase === 'press' && press.menuSeen) this.handlers.onContext(press.start);
  }

  leave(): void { this.pointer = null; }

  /** Bricht einen offenen Rahmen ab. Liefert true, wenn es einen gab. */
  cancelBox(): boolean {
    if (this.press?.phase !== 'box') return false;
    this.spend(this.press);
    return true;
  }

  /** Fenster verloren: alles loslassen, ohne etwas auszulösen. */
  abandon(): void {
    if (this.press) this.spend(this.press);
  }

  /** contextmenu löst nur dann selbst aus, wenn es keinen zugehörigen Tastendruck gab. */
  contextMenu(time: number, at: ScreenPoint): void {
    if (this.press) this.press.menuSeen = true;
    else if (time - this.lastRelease > MENU_ECHO) this.handlers.onContext(at);
  }

  private track(press: Press, at: ScreenPoint, time: number): void {
    if (press.phase === 'press') {
      if (this.placing && press.role === 'select') {
        press.last = at;
        return;
      }
      if (Math.hypot(at.x - press.start.x, at.y - press.start.y) < DRAG_FROM) return;
      // Beim Schieben wird der Schwellenweg nicht nachgeholt, damit nichts springt.
      press.phase = press.role === 'select' ? 'box' : 'pan';
    } else if (press.phase === 'pan') this.camera.panBy(at.x - press.last.x, at.y - press.last.y);
    press.last = at;
    if (press.phase === 'pan') this.fling.add(time, at.x, at.y);
    else if (press.phase === 'box') this.box.show(press.start, at);
  }

  private finish(press: Press, { timeStamp, shiftKey }: PointerEvent): void {
    this.reset(timeStamp);
    if (press.phase === 'pan') this.fling.release(timeStamp, this.camera);
    else if (press.phase === 'box') this.handlers.onBox(press.start, press.last, shiftKey);
    else if (press.phase === 'press' && press.role === 'context') this.handlers.onContext(press.start);
    else if (press.phase === 'press' && press.role === 'select') this.click(press, timeStamp, shiftKey);
  }

  private click({ start: at, last }: Press, time: number, additive: boolean): void {
    if (this.placing) {
      this.lastClick = null;
      this.handlers.onClick(last, additive, false);
      return;
    }
    const before = this.lastClick;
    const repeated = !additive && before !== null && time - before.time < DOUBLE_CLICK.time
      && Math.hypot(at.x - before.at.x, at.y - before.at.y) <= DOUBLE_CLICK.distance;
    this.lastClick = additive || repeated ? null : { time, at };
    this.handlers.onClick(at, additive, repeated);
  }

  private spend(press: Press): void {
    press.phase = 'spent';
    this.box.hide();
  }

  private reset(time: number): void {
    this.press = null;
    this.lastRelease = time;
    this.box.hide();
  }
}
