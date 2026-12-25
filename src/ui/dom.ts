import { ariaShortcut, type HudAction } from './hotkeys';
import { icon, type IconName } from './icons';

/** Baustein des HUD. `update` läuft gedrosselt oder pro Frame, je nach Bauteil. */
export interface HudPart {
  readonly element: HTMLElement;
  update(dt: number): void;
  destroy(): void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = '', text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Schreibt nur bei echter Änderung ins DOM. */
export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function setAttr(node: HTMLElement, name: string, value: string): void {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

export function setHidden(node: HTMLElement, hidden: boolean): void {
  if (node.hidden !== hidden) node.hidden = hidden;
}

export function setPressed(button: HTMLElement, pressed: boolean): void {
  setAttr(button, 'aria-pressed', String(pressed));
}

/** Tooltip im HUD-Stil statt des trägen `title`. Die Taste kommt aus der zentralen Liste. */
export function setTip(node: HTMLElement, text: string, action?: HudAction): void {
  setAttr(node, 'data-tip', text);
  if (!action) return;
  setAttr(node, 'data-tip-action', action);
  setAttr(node, 'aria-keyshortcuts', ariaShortcut(action));
}

/** Name für Vorlesehilfen und Tooltip eines reinen Symbolknopfs. */
export function setLabel(button: HTMLElement, label: string, action?: HudAction): void {
  setAttr(button, 'aria-label', label);
  setTip(button, label, action);
}

export function iconButton(name: IconName, label: string, onClick: () => void, action?: HudAction): HTMLButtonElement {
  const button = el('button', 'hud-btn');
  button.type = 'button';
  button.append(icon(name));
  setLabel(button, label, action);
  button.addEventListener('click', onClick);
  return button;
}

/** Meldet höchstens alle `interval` Sekunden, dass wieder gearbeitet werden soll. */
export function createThrottle(interval: number): (dt: number) => boolean {
  let elapsed = interval;
  return (dt) => {
    elapsed += dt;
    if (elapsed < interval) return false;
    elapsed %= interval;
    return true;
  };
}
