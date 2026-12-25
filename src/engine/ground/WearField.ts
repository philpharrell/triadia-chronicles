import type { MapData, PathWear } from '../../core/contracts';
import { wrap } from '../../core/torus';

/** Bildpunkte je Kachel in der Pfadkarte. Vielfaches von 4, damit WebGL die Zeilen ohne Füllbytes liest. */
export const WEAR_DETAIL = 8;
const REFRESH_SECONDS = 0.25;
const NEIGHBOURS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;
const VISIBLE_FROM = 0.07;

/** Zeichnet betretene Kacheln als verbundene, weiche Wege in eine feine Karte. */
export class WearField {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;
  private waited = 0;

  constructor(private readonly map: MapData, private readonly wear: PathWear) {
    this.width = map.width * WEAR_DETAIL;
    this.height = map.height * WEAR_DETAIL;
    this.pixels = new Uint8Array(this.width * this.height);
    for (let i = 0; i < wear.values.length; i += 1) {
      if ((wear.values[i] ?? 0) > VISIBLE_FROM) this.paintTile(i % map.width, Math.floor(i / map.width));
    }
  }

  /** Holt gedrosselt geänderte Kacheln ab. Liefert true, wenn neu hochgeladen werden muss. */
  update(dt: number): boolean {
    this.waited += dt;
    if (this.waited < REFRESH_SECONDS) return false;
    this.waited = 0;
    const dirty = this.wear.takeDirty();
    if (dirty.length === 0) return false;
    const { width, height } = this.map;
    const affected = new Set<number>();
    for (const i of dirty) {
      const x = i % width;
      const y = Math.floor(i / width);
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) affected.add(wrap(y + oy, height) * width + wrap(x + ox, width));
      }
    }
    for (const i of affected) this.paintTile(i % width, Math.floor(i / width));
    return true;
  }

  private value(x: number, y: number): number {
    return this.wear.values[wrap(y, this.map.height) * this.map.width + wrap(x, this.map.width)] ?? 0;
  }

  /** Wegstücke, die diese Kachel berühren können: [x0, y0, x1, y1, Stärke] ab der Kachelecke. */
  private segments(x: number, y: number): number[][] {
    const result: number[][] = [];
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        const from = this.value(x + ox, y + oy);
        if (from < VISIBLE_FROM) continue;
        result.push([ox + 0.5, oy + 0.5, ox + 0.5, oy + 0.5, from * 0.8]);
        for (const [dx, dy] of NEIGHBOURS) {
          const to = this.value(x + ox + dx, y + oy + dy);
          if (to < VISIBLE_FROM) continue;
          const strength = Math.min(from, to) * 0.7 + Math.max(from, to) * 0.3;
          // Schräge Abkürzung nur, wenn der Weg nicht ohnehin über Eck führt.
          if (dx !== 0 && dy !== 0) {
            const detour = Math.max(this.value(x + ox + dx, y + oy), this.value(x + ox, y + oy + dy));
            if (detour > strength * 0.6) continue;
          }
          result.push([ox + 0.5, oy + 0.5, ox + dx + 0.5, oy + dy + 0.5, strength]);
        }
      }
    }
    return result;
  }

  /** Zwischen vier betretenen Kachelmitten ist der Boden durchgehend kahl, sonst blieben Grasinseln im Raster stehen. */
  private plazas(x: number, y: number): number[] {
    const result: number[] = [];
    for (let oy = -1; oy <= 0; oy += 1) {
      for (let ox = -1; ox <= 0; ox += 1) {
        result.push(Math.min(this.value(x + ox, y + oy), this.value(x + ox + 1, y + oy), this.value(x + ox, y + oy + 1), this.value(x + ox + 1, y + oy + 1)));
      }
    }
    return result;
  }

  private paintTile(x: number, y: number): void {
    const segments = this.segments(x, y);
    const plazas = this.plazas(x, y);
    for (let py = 0; py < WEAR_DETAIL; py += 1) {
      const row = (y * WEAR_DETAIL + py) * this.width + x * WEAR_DETAIL;
      for (let px = 0; px < WEAR_DETAIL; px += 1) {
        const u = (px + 0.5) / WEAR_DETAIL;
        const v = (py + 0.5) / WEAR_DETAIL;
        let clear = 1;
        for (const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, strength = 0] of segments) {
          const dx = x1 - x0;
          const dy = y1 - y0;
          const length = dx * dx + dy * dy;
          const t = length > 0 ? Math.min(1, Math.max(0, ((u - x0) * dx + (v - y0) * dy) / length)) : 0;
          const distance = Math.hypot(u - x0 - dx * t, v - y0 - dy * t);
          const reach = 0.28 + strength * 0.27;
          if (distance >= reach) continue;
          const falloff = 1 - distance / reach;
          clear *= 1 - Math.min(0.97, (0.3 + strength * 0.75) * falloff * falloff * (3 - 2 * falloff));
        }
        const plaza = plazas[(v < 0.5 ? 0 : 2) + (u < 0.5 ? 0 : 1)] ?? 0;
        if (plaza > VISIBLE_FROM) clear *= 1 - Math.min(0.9, 0.25 + plaza * 0.65);
        this.pixels[row + px] = Math.round((1 - clear) * 255);
      }
    }
  }
}
