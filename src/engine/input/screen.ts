/** Zeigerposition: x und y in CSS-Pixeln der Zeichenfläche, windowX und windowY im Fenster. */
export interface ScreenPoint {
  x: number;
  y: number;
  windowX: number;
  windowY: number;
}

export function screenPoint(target: HTMLElement, { clientX, clientY }: { clientX: number; clientY: number }): ScreenPoint {
  const box = target.getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top, windowX: clientX, windowY: clientY };
}

export const IS_MAC = /mac/i.test(navigator.platform);
