import type { Container, Texture } from 'pixi.js';
import { Sprite } from 'pixi.js';
import type { EffectSprite, Sprite2D } from './TextureStore';

const HIGHLIGHT = 0xffe9bd;

/** Wiederverwendete Sprites einer Ebene: je Bild begin(), beliebig viele Entnahmen, end(). */
export class SpritePool {
  private readonly sprites: Sprite[] = [];
  private used = 0;

  constructor(private readonly parent: Container) {}

  begin(): void { this.used = 0; }

  end(): void {
    for (let i = this.used; i < this.sprites.length; i += 1) {
      const sprite = this.sprites[i];
      if (!sprite || !sprite.visible) break;
      sprite.visible = false;
    }
  }

  /** Alle derzeit gezeigten Sprites in Entnahmereihenfolge. */
  get active(): number { return this.used; }
  at(index: number): Sprite | undefined { return this.sprites[index]; }

  effect(source: EffectSprite, x: number, y: number, scale = 1, depth = 0): Sprite {
    return this.take(source.texture, source.anchorX, source.anchorY, source.unit * scale, x, y, depth);
  }

  frame(source: Sprite2D, index: number, x: number, y: number, scale: number, depth: number): Sprite | null {
    const texture = source.frames[index] ?? source.frames[0];
    return texture ? this.take(texture, source.anchorX, source.anchorY, source.unit * scale, x, y, depth) : null;
  }

  /** Legt eine schwach leuchtende Kopie genau über ein gezeichnetes Sprite. */
  highlight(original: Sprite): void {
    const { texture, anchor, position, zIndex, scale, skew, alpha } = original;
    const copy = this.take(texture, anchor.x, anchor.y, 1, position.x, position.y, zIndex + 0.001);
    copy.scale.copyFrom(scale);
    copy.skew.x = skew.x;
    copy.rotation = original.rotation;
    copy.tint = HIGHLIGHT;
    copy.alpha = alpha * 0.2;
    copy.blendMode = 'add';
  }

  take(texture: Texture, anchorX: number, anchorY: number, scale: number, x: number, y: number, depth: number): Sprite {
    let sprite = this.sprites[this.used];
    if (!sprite) {
      sprite = new Sprite(texture);
      this.sprites.push(sprite);
      this.parent.addChild(sprite);
    }
    this.used += 1;
    if (sprite.texture !== texture) sprite.texture = texture;
    if (sprite.anchor.x !== anchorX || sprite.anchor.y !== anchorY) sprite.anchor.set(anchorX, anchorY);
    sprite.scale.set(scale);
    sprite.position.set(x, y);
    if (sprite.zIndex !== depth) sprite.zIndex = depth;
    if (sprite.alpha !== 1) sprite.alpha = 1;
    if (sprite.skew.x !== 0) sprite.skew.x = 0;
    if (sprite.rotation !== 0) sprite.rotation = 0;
    if (sprite.tint !== 0xffffff) sprite.tint = 0xffffff;
    if (sprite.blendMode !== 'normal') sprite.blendMode = 'normal';
    if (!sprite.visible) sprite.visible = true;
    return sprite;
  }
}
