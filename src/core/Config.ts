export const CONFIG = {
  map: { width: 72, height: 72 },
  /** Größere Karte mit Platz für die Nachbarvölker und weitere eigene Städte. */
  sharedMap: { width: 96, height: 96 },
  /** Feste Simulationsschritte pro Sekunde. */
  tickRate: 10,
  /** Höchstens so viele Schritte je Frame, danach wird Rückstand verworfen. */
  maxStepsPerFrame: 12,
  /** Isometrische Rautengröße in Weltpixeln bei Zoom 1. */
  tile: { halfWidth: 32, halfHeight: 16 },
  zoom: { min: 0.45, max: 3, start: 1.25 },
} as const;
