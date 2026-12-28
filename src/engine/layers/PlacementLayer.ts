import type { PlacementCheck } from '../../core/contracts';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import { buildingKey } from './buildingArt';
import type { Frame, Layers } from './scene';

const FREE = 0xb4ff86;
const TAKEN = 0xff5a48;
const GHOST_FREE = 0xd2ffc4;
const GHOST_TAKEN = 0xff9c8e;
const DOOR = 0xffe9a6;
/** So stark scheinen die Kacheln durch Bäume und Häuser davor. */
const SHINE = 0.34;

/**
 * Bauvorschau: durchscheinendes Gebäude auf grünen und roten Kacheln, die Tür ist markiert.
 * Es steht schon richtig zwischen Bäumen und Nachbarn, nur ein Schimmer der Kacheln bleibt überall sichtbar.
 */
export class PlacementLayer {
  check: PlacementCheck | null = null;
  private readonly tiles: SpritePool;
  private readonly ghost: SpritePool;
  private readonly shine: SpritePool;

  constructor(layers: Layers) {
    this.tiles = new SpritePool(layers.markers);
    this.ghost = new SpritePool(layers.objects);
    this.shine = new SpritePool(layers.plan);
  }

  update({ state: { map }, store, view, time }: Frame): void {
    this.tiles.begin();
    this.ghost.begin();
    this.shine.begin();
    const { check } = this;
    if (check) {
      const valid = check.problems.length === 0;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
      const tile = store.get('marker/tile');
      for (const { x: tileX, y: tileY, ok } of tile ? check.tiles : []) {
        forEachImage(map, tileX + 0.5, tileY + 0.5, view, 60, (x, y) => {
          for (const pool of [this.tiles, this.shine]) {
            const sprite = tile && pool.frame(tile, 0, x, y, 1, 0);
            if (!sprite) return;
            sprite.tint = ok ? FREE : TAKEN;
            sprite.alpha = (ok ? 0.86 : 0.72 + pulse * 0.16) * (pool === this.shine ? SHINE : 1);
          }
        });
      }
      // Gleich nach dem Drehen hilft kurz das gespiegelte Bild der anderen Seite aus.
      const turned = store.get(buildingKey(check));
      const art = turned ?? store.peek(buildingKey({ ...check, facing: check.facing === 'left' ? 'right' : 'left' }));
      const half = check.size / 2;
      if (art) {
        forEachImage(map, check.x + half, check.y + half, view, 300, (x, y) => {
          const sprite = this.ghost.frame(art, 0, x, y, 1, y);
          if (!sprite) return;
          if (!turned) sprite.scale.x = -sprite.scale.x;
          sprite.alpha = valid ? 0.8 : 0.6;
          sprite.tint = valid ? GHOST_FREE : GHOST_TAKEN;
        });
      }
      const door = store.get('marker/door');
      if (door) {
        // Weit weg bleibt die Türmarke groß genug, um die Ausrichtung zu erkennen.
        const scale = Math.max(1, 0.8 / view.zoom) * (1 + pulse * 0.06);
        forEachImage(map, check.door.x + 0.5, check.door.y + 0.5, view, 60, (x, y) => {
          const sprite = this.shine.frame(door, 0, x, y, scale, 0);
          if (sprite) sprite.tint = valid ? DOOR : TAKEN;
        });
      }
    }
    this.tiles.end();
    this.ghost.end();
    this.shine.end();
  }
}
