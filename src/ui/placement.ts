export interface Size { width: number; height: number }
export interface Box { left: number; top: number; right: number; bottom: number }
export interface Spot { x: number; y: number }

/** Mindestabstand zum Fensterrand. */
const EDGE = 8;

const clamp = (value: number, size: number, limit: number): number =>
  Math.max(EDGE, Math.min(value, limit - size - EDGE));

/** Rechts unter dem Zeiger, an den Rändern auf die andere Seite geklappt. Der Zeiger bleibt immer frei. */
export function placeAtPointer(pointer: Spot, size: Size, view: Size, gap: number): Spot {
  const right = pointer.x + gap;
  const below = pointer.y + gap;
  const x = right + size.width + EDGE > view.width ? pointer.x - gap - size.width : right;
  const y = below + size.height + EDGE > view.height ? pointer.y - gap - size.height : below;
  return { x: clamp(x, size.width, view.width), y: clamp(y, size.height, view.height) };
}

/** Mittig über einem Bedienelement, in der oberen Bildhälfte darunter. */
export function placeAtControl(box: Box, size: Size, view: Size, gap: number): Spot {
  const upper = box.top + box.bottom < view.height;
  return {
    x: clamp((box.left + box.right - size.width) / 2, size.width, view.width),
    y: clamp(upper ? box.bottom + gap : box.top - gap - size.height, size.height, view.height),
  };
}

/** Mittig über einer Stelle, nur ohne Platz darüber darunter. So bleibt der Tooltip am Zeiger lesbar. */
export function placeAbove(box: Box, size: Size, view: Size, gap: number): Spot {
  const above = box.top - gap - size.height;
  return {
    x: clamp((box.left + box.right - size.width) / 2, size.width, view.width),
    y: clamp(above >= EDGE ? above : box.bottom + gap, size.height, view.height),
  };
}
