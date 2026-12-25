import { CONFIG } from '../core/Config';
import type { CameraView, TilePos } from '../core/contracts';
import { tileToWorld, worldToTile } from '../core/iso';
import type { TorusSize } from '../core/torus';
import { wrap, wrapDelta } from '../core/torus';
import type { View } from './view';

const { min: MIN_ZOOM, max: MAX_ZOOM } = CONFIG.zoom;
const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
/** Anteil des Restwegs, der in dt zurückgelegt wird, unabhängig von der Bildrate. */
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

const ZOOM_RATE = 15;
const TRAVEL_RATE = 5.5;
const FRICTION = 4.2;
const KEY_SPEED = 820;

/** Endlose Kamera auf dem Torus. Die Mitte wird gewickelt, alles andere hängt nur von ihr ab. */
export class Camera implements CameraView {
  /** Bildschirmgröße in CSS-Pixeln. */
  private width = 1;
  private height = 1;
  private x = 0;
  private y = 0;
  private scale: number = CONFIG.zoom.start;
  private targetZoom: number = CONFIG.zoom.start;
  private anchorX = 0;
  private anchorY = 0;
  private velocityX = 0;
  private velocityY = 0;
  private travelX = 0;
  private travelY = 0;
  private keyX = 0;
  private keyY = 0;

  constructor(private map: TorusSize) {}

  get zoom(): number { return this.scale; }
  get center(): TilePos {
    const tile = worldToTile(this.x, this.y);
    return { x: wrap(tile.x, this.map.width), y: wrap(tile.y, this.map.height) };
  }
  get worldX(): number { return this.x; }
  get worldY(): number { return this.y; }

  corners(): [TilePos, TilePos, TilePos, TilePos] {
    const at = (sx: number, sy: number): TilePos => {
      const world = this.toWorld(sx, sy);
      return worldToTile(world.x, world.y);
    };
    return [at(0, 0), at(this.width, 0), at(this.width, this.height), at(0, this.height)];
  }

  focus(pos: TilePos, zoom?: number): void {
    const { center } = this;
    const way = tileToWorld(wrapDelta(center.x, pos.x, this.map.width), wrapDelta(center.y, pos.y, this.map.height));
    this.travelX = way.x;
    this.travelY = way.y;
    this.velocityX = 0;
    this.velocityY = 0;
    if (zoom !== undefined) this.aimZoom(zoom, this.width / 2, this.height / 2);
  }

  zoomBy(factor: number): void {
    this.aimZoom(this.targetZoom * factor, this.width / 2, this.height / 2);
  }

  /** Setzt die Kamera ohne Fahrt, etwa beim Start oder in einer neuen Welt. */
  jump(map: TorusSize, pos: TilePos): void {
    this.map = map;
    const world = tileToWorld(pos.x, pos.y);
    this.x = world.x;
    this.y = world.y;
    this.halt();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  toWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.x + (sx - this.width / 2) / this.scale, y: this.y + (sy - this.height / 2) / this.scale };
  }

  view(out: View): View {
    const halfWidth = this.width / 2 / this.scale;
    const halfHeight = this.height / 2 / this.scale;
    out.left = this.x - halfWidth;
    out.right = this.x + halfWidth;
    out.top = this.y - halfHeight;
    out.bottom = this.y + halfHeight;
    out.zoom = this.scale;
    return out;
  }

  /** Stoppt Schwung und Kamerafahrt, sobald der Spieler eingreift. */
  halt(): void {
    this.velocityX = 0;
    this.velocityY = 0;
    this.travelX = 0;
    this.travelY = 0;
  }

  /** Verschiebt den Boden um Bildschirmpixel, wie an der Hand geführt. */
  panBy(dx: number, dy: number): void {
    this.travelX = 0;
    this.travelY = 0;
    this.move(-dx / this.scale, -dy / this.scale);
  }

  fling(velocityX: number, velocityY: number): void {
    this.velocityX = velocityX;
    this.velocityY = velocityY;
  }

  /** Weicher Zoom auf einen Bildschirmpunkt. */
  zoomAt(factor: number, sx: number, sy: number): void {
    this.aimZoom(this.targetZoom * factor, sx, sy);
  }

  /** Unmittelbarer Zoom für Fingergesten. */
  pinchAt(factor: number, sx: number, sy: number): void {
    this.applyZoom(clampZoom(this.scale * factor), sx, sy);
    this.targetZoom = this.scale;
  }

  setKeyPan(x: number, y: number): void {
    this.keyX = x;
    this.keyY = y;
    if (x !== 0 || y !== 0) this.halt();
  }

  update(dt: number): void {
    if (this.targetZoom !== this.scale) {
      const next = this.scale * (this.targetZoom / this.scale) ** ease(ZOOM_RATE, dt);
      const done = Math.abs(next / this.targetZoom - 1) < 0.0008;
      this.applyZoom(done ? this.targetZoom : next, this.anchorX, this.anchorY);
    }
    if (this.keyX !== 0 || this.keyY !== 0) {
      const length = Math.hypot(this.keyX, this.keyY);
      const step = (KEY_SPEED * dt) / this.scale / length;
      this.move(this.keyX * step, this.keyY * step);
    }
    if (this.travelX !== 0 || this.travelY !== 0) {
      const part = ease(TRAVEL_RATE, dt);
      const near = Math.hypot(this.travelX, this.travelY) < 0.3;
      const dx = near ? this.travelX : this.travelX * part;
      const dy = near ? this.travelY : this.travelY * part;
      this.travelX -= dx;
      this.travelY -= dy;
      this.move(dx, dy);
    }
    if (this.velocityX !== 0 || this.velocityY !== 0) {
      this.move((-this.velocityX * dt) / this.scale, (-this.velocityY * dt) / this.scale);
      const keep = Math.exp(-FRICTION * dt);
      this.velocityX *= keep;
      this.velocityY *= keep;
      if (Math.hypot(this.velocityX, this.velocityY) < 6) this.fling(0, 0);
    }
  }

  private aimZoom(zoom: number, sx: number, sy: number): void {
    this.targetZoom = clampZoom(zoom);
    this.anchorX = sx;
    this.anchorY = sy;
  }

  private applyZoom(zoom: number, sx: number, sy: number): void {
    const ox = sx - this.width / 2;
    const oy = sy - this.height / 2;
    const dx = ox / this.scale - ox / zoom;
    const dy = oy / this.scale - oy / zoom;
    this.scale = zoom;
    this.move(dx, dy);
  }

  private move(dx: number, dy: number): void {
    const tile = worldToTile(this.x + dx, this.y + dy);
    const world = tileToWorld(wrap(tile.x, this.map.width), wrap(tile.y, this.map.height));
    this.x = world.x;
    this.y = world.y;
  }
}
