/** Die Felder eines WheelEvent, an denen sich Mausrad und Trackpad unterscheiden. */
export type WheelReading = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'shiftKey'> & { wheelDeltaY?: number };

export type WheelSource = 'mouse' | 'trackpad' | 'unclear';

/** Pixel je Zeile in WebKit und Chromium. */
const LINE = 40;

/**
 * Mausrad oder Trackpad, hergeleitet aus den Quellen von WebKit und Chromium:
 * - Safari meldet immer wheelDelta = -3 * delta, das Verhältnis verrät also nichts. Das Mausrad liefert dort
 *   beschleunigte Zeilen als 16.16-Festkommazahl mal 40, etwa 4.000244 Pixel. Das Trackpad liefert ganze oder halbe Pixel.
 * - Chrome auf dem Mac meldet fürs Trackpad ganze Pixel mit wheelDelta = -3 * delta. Beim Mausrad zählt
 *   wheelDelta unbeschleunigte Rasten zu 120, delta aber beschleunigte Zeilen, das Verhältnis weicht ab.
 * - Unter Windows und Linux ist das Verhältnis immer gleich, dort verraten ganze Rasten das Mausrad.
 */
export function wheelSource(event: WheelReading, safari: boolean, mac: boolean): WheelSource {
  const { deltaX, deltaY, deltaMode, shiftKey } = event;
  if (deltaMode !== 0) return 'mouse';
  // Mit Umschalt macht das System aus dem Mausrad eine seitliche Bewegung.
  if (deltaX !== 0) return shiftKey ? 'unclear' : 'trackpad';
  if (deltaY === 0) return 'unclear';
  if (safari) {
    if (deltaY % (LINE / 2) === 0) return 'unclear';
    const fixed = (deltaY / LINE) * 65536;
    return (deltaY * 2) % 1 !== 0 && Math.abs(fixed - Math.round(fixed)) < 0.02 ? 'mouse' : 'trackpad';
  }
  const legacy = event.wheelDeltaY ?? 0;
  if (Math.abs(legacy + deltaY * 3) > 2) {
    if (mac) return 'mouse';
    return legacy === 0 ? 'unclear' : legacy % 120 === 0 ? 'mouse' : 'trackpad';
  }
  return deltaY % LINE === 0 ? 'unclear' : 'trackpad';
}

/** Rasten für den Zoom. Eine langsame Raste zählt in Safari nur Bruchteile, soll aber als ganze wirken. */
export function wheelNotches({ deltaY, deltaMode, wheelDeltaY = 0 }: WheelReading): number {
  const raw = wheelDeltaY !== 0 ? -wheelDeltaY / 120 : deltaMode === 1 ? deltaY / 3 : deltaY / 100;
  return Math.sign(raw) * Math.max(1, Math.min(3, Math.abs(raw)));
}
