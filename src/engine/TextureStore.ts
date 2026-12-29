import { CanvasSource, ImageSource, Rectangle, Texture } from 'pixi.js';
import { NATION_IDS } from '../core/contracts';
import type { EffectKey } from '../assets/effects';
import { paintEffect } from '../assets/effects';
import { blurAlpha, createCanvas } from '../assets/kit/surface';
import type { Steps } from '../assets/figures/citizens';
import type { SpriteArt, SpriteKey } from '../assets/spriteRegistry';
import { resolve } from '../assets/spriteRegistry';

const PAGE_SIZE = 2048;
const PADDING = 8;
/** Kleinere Einzelbilder teilen sich einen Atlas, größere bekommen eine eigene Textur. */
const ATLAS_LIMIT = 520;
/** Große Einzeltexturen dürfen zusammen so viel Speicher belegen, danach gehen die am längsten ungenutzten. */
const SINGLE_BUDGET = 420 * 1024 * 1024;
/** Jünger Benutztes bleibt in jedem Fall, gezählt in Bildern. */
const KEEP_FRAMES = 900;
const FOREIGN_FRAMES = 240;
/** Vorsorglich gemalt wird nur alle paar Bilder und nur, wenn nichts Sichtbares wartet. */
const WISH_PAUSE = 12;
/** So lange darf je Bild an Figuren gemalt werden, in Millisekunden. */
const PAINT_BUDGET = 5;
/** Bilder, nach denen eine nicht mehr gefragte feine Fassung aus der Warteliste fällt. */
const NEAR_PATIENCE = 20;
/** Grafiken mit geworfenem Schatten. Ruhende Gebäude benutzen den ihres normalen Bilds. */
const SHADOWED = new Set(['building', 'site', 'node', 'rubble', 'pile']);
/** Bögen mit vielen Bewegungen brauchen lange. Einzelbilder wie Gebäude und Bäume werden daneben fertig, statt anzustehen. */
const SHEETS = new Set(['citizen', 'criminal', 'chase', 'unit', 'animal', 'near']);
const isSheet = (key: SpriteKey): boolean => SHEETS.has(key.slice(0, key.indexOf('/')));
const MIP = { scaleMode: 'linear', mipmapFilter: 'linear', autoGenerateMipmaps: true } as const;

type Picture = HTMLCanvasElement | HTMLImageElement;
interface Page { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; source: CanvasSource; x: number; y: number; row: number; dirty: boolean }

/** Grafik mit fertigen Texturen, Maßen in Weltpixeln und Trefferfläche. */
export interface Sprite2D {
  frames: readonly Texture[];
  columns: number;
  rows: number;
  /** Faktor von Texturpixeln zu Weltpixeln. */
  unit: number;
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
  emitters: SpriteArt['emitters'];
  crops: SpriteArt['crops'];
  /** Eigenes PNG statt der gemalten Grafik. */
  own: boolean;
  /** Höhe des obersten sichtbaren Punkts über dem Fußpunkt in Weltpixeln. */
  top: number;
  /** Prüft einen Punkt relativ zum Fußpunkt in Weltpixeln. */
  hit(x: number, y: number): boolean;
}

export interface EffectSprite { texture: Texture; unit: number; anchorX: number; anchorY: number }

const sizeOf = (image: Picture): [number, number] =>
  image instanceof HTMLCanvasElement ? [image.width, image.height] : [image.naturalWidth, image.naturalHeight];

const NATIONS = new Set<string>(NATION_IDS);
const isForeign = (key: SpriteKey, kept: ReadonlySet<string>): boolean => {
  const nation = key.split('/')[1] ?? '';
  return NATIONS.has(nation) && !kept.has(nation);
};

/** Besitzt alle Sprite-Texturen, malt Fehlendes nach und nach und packt Kleines in Atlanten. */
export class TextureStore {
  private readonly pages: Page[] = [];
  private readonly singles = new Map<SpriteKey, { source: CanvasSource | ImageSource; bytes: number; used: number }>();
  private readonly wishes: SpriteKey[] = [];
  private singleBytes = 0;
  private nations: ReadonlySet<string> | null = null;
  private frameCount = 0;
  private readonly sprites = new Map<SpriteKey, Sprite2D>();
  private readonly effects = new Map<EffectKey, EffectSprite>();
  private readonly shadows = new Map<SpriteKey, EffectSprite>();
  /** Angeforderte Grafiken und das Bild, in dem sie zuletzt gefehlt haben. */
  private readonly waiting = new Map<SpriteKey, number>();
  /** Bis dahin darf in diesem Bild gemalt werden. */
  private deadline = 0;
  /** Woran gerade gemalt wird, höchstens ein Bogen und ein Einzelbild zugleich. */
  private readonly painting = new Set<SpriteKey>();
  /** Setzt unterbrochene Malarbeiten im nächsten Bild fort. */
  private paused: (() => void)[] = [];
  private closed = false;

  /** Fertige Grafik oder null. Fehlende werden vorgemerkt und in den nächsten Bildern gemalt. */
  get(key: SpriteKey): Sprite2D | null {
    const known = this.sprites.get(key);
    if (!known) this.waiting.set(key, this.frameCount);
    this.touch(key);
    return known ?? null;
  }

  /** Wie get(), aber ohne die Grafik anzufordern. */
  peek(key: SpriteKey): Sprite2D | null {
    this.touch(key);
    return this.sprites.get(key) ?? null;
  }

  /** Grafiken, die bald gebraucht werden könnten. Sie entstehen in ruhigen Momenten. */
  wish(keys: Iterable<SpriteKey>): void {
    this.wishes.length = 0;
    for (const key of keys) if (!this.sprites.has(key)) this.wishes.push(key);
  }

  /** Große Grafiken anderer Völker als dieser verschwinden, sobald sie kurze Zeit ungenutzt sind. */
  keepNations(nations: ReadonlySet<string>): void {
    this.nations = nations;
  }

  private touch(key: SpriteKey): void {
    const single = this.singles.get(key);
    if (single) single.used = this.frameCount;
  }

  shadow(key: SpriteKey): EffectSprite | null { return this.shadows.get(key) ?? null; }

  effect(key: EffectKey): EffectSprite {
    const known = this.effects.get(key);
    if (known) return known;
    const surface = paintEffect(key);
    const effect: EffectSprite = {
      texture: this.pack(surface.canvas), unit: 1 / surface.scale,
      anchorX: surface.anchorX / surface.width, anchorY: surface.anchorY / surface.height,
    };
    this.effects.set(key, effect);
    return effect;
  }

  async preload(keys: Iterable<SpriteKey>): Promise<void> {
    for (const key of keys) await this.load(key);
  }

  /** Zuerst kommt, was noch gar nicht zu sehen ist, dann die feinen Fassungen. Was davon niemand mehr braucht, fällt weg. */
  private nextWaiting(sheets: boolean): SpriteKey | undefined {
    let near: SpriteKey | undefined;
    for (const [key, asked] of this.waiting) {
      if (isSheet(key) !== sheets) continue;
      if (!key.startsWith('near/')) return key;
      if (this.frameCount - asked > NEAR_PATIENCE) this.waiting.delete(key);
      else near ??= key;
    }
    return near;
  }

  /** Je Bild wird nur kurz gemalt, damit nichts ruckelt. Danach geänderte Atlanten hochladen. */
  pump(): void {
    this.frameCount += 1;
    // Auf Vorrat nur, solange dafür nichts Benutztes weichen müsste.
    if (this.painting.size === 0 && this.waiting.size === 0 && this.frameCount % WISH_PAUSE === 0 && this.singleBytes < SINGLE_BUDGET * 0.8) {
      const wish = this.wishes.shift();
      if (wish !== undefined && !this.sprites.has(wish)) this.waiting.set(wish, this.frameCount);
    }
    if (this.singleBytes > SINGLE_BUDGET) this.evict(KEEP_FRAMES);
    else if (this.nations) this.evict(FOREIGN_FRAMES, this.nations);
    const { paused } = this;
    this.paused = [];
    for (const resume of paused) resume();
    for (const sheets of [false, true]) this.paintNext(sheets);
    for (const page of this.pages) {
      if (page.dirty) page.source.update();
      page.dirty = false;
    }
  }

  private paintNext(sheets: boolean): void {
    if ([...this.painting].some((key) => isSheet(key) === sheets)) return;
    const next = this.nextWaiting(sheets);
    if (next === undefined) return;
    this.painting.add(next);
    this.load(next, true).catch((error: unknown) => console.warn(`Grafik ${next} fehlt`, error)).finally(() => {
      this.waiting.delete(next);
      this.painting.delete(next);
    });
  }

  destroy(): void {
    this.closed = true;
    for (const { source } of this.pages) source.destroy();
    for (const { source } of this.singles.values()) source.destroy();
  }

  /** Gibt die am längsten ungenutzte große Grafik frei, mit `kept` nur solche fremder Völker. Bei Bedarf entsteht sie neu. */
  private evict(idle: number, kept?: ReadonlySet<string>): void {
    let oldest: SpriteKey | null = null;
    let used = this.frameCount - idle;
    for (const [key, single] of this.singles) {
      if (single.used >= used || (kept && !isForeign(key, kept))) continue;
      oldest = key;
      used = single.used;
    }
    const single = oldest ? this.singles.get(oldest) : undefined;
    if (!oldest || !single) return;
    for (const frame of this.sprites.get(oldest)?.frames ?? []) frame.destroy();
    single.source.destroy();
    this.singles.delete(oldest);
    this.sprites.delete(oldest);
    this.singleBytes -= single.bytes;
  }

  private nextFrame(): Promise<void> {
    return new Promise((done) => { this.paused.push(done); });
  }

  /** Im laufenden Spiel (`gently`) verteilt sich die Arbeit an einer Grafik auf mehrere Bilder. */
  private async load(key: SpriteKey, gently = false): Promise<void> {
    if (this.sprites.has(key)) return;
    const steps: Steps = [];
    const art = await resolve(key, gently ? steps : undefined);
    for (const step of steps) {
      if (performance.now() >= this.deadline) {
        await this.nextFrame();
        this.deadline = performance.now() + PAINT_BUDGET;
      }
      if (this.closed) return;
      step();
    }
    if (this.closed) return;
    const [width, height] = sizeOf(art.image);
    const cellWidth = width / art.columns;
    const cellHeight = height / art.rows;
    const single = art.columns * art.rows === 1;
    if (gently && single) await this.nextFrame();
    const outline = single ? readOutline(art) : { hit: () => false, top: cellHeight / art.scale * art.anchor[1] };
    if (gently && single) await this.nextFrame();
    const casts = single && SHADOWED.has(key.slice(0, key.indexOf('/'))) && !this.shadows.has(key);
    if (casts) this.shadows.set(key, this.castShadow(art));
    if (gently && casts) await this.nextFrame();
    if (this.closed) return;
    const whole = single && Math.max(width, height) <= ATLAS_LIMIT ? this.pack(art.image) : null;
    const frames = whole ? [whole] : this.slice(key, art, cellWidth, cellHeight);
    this.sprites.set(key, {
      frames, columns: art.columns, rows: art.rows, unit: 1 / art.scale,
      anchorX: art.anchor[0], anchorY: art.anchor[1], width: cellWidth / art.scale, height: cellHeight / art.scale,
      emitters: art.emitters, crops: art.crops, own: art.own === true, ...outline,
    });
  }

  private slice(key: SpriteKey, art: SpriteArt, cellWidth: number, cellHeight: number): Texture[] {
    const { image } = art;
    const source = image instanceof HTMLCanvasElement
      ? new CanvasSource({ resource: image, ...MIP })
      : new ImageSource({ resource: image, ...MIP });
    const [width, height] = sizeOf(image);
    const bytes = width * height * 4 * 1.33;
    this.singles.set(key, { source, bytes, used: this.frameCount });
    this.singleBytes += bytes;
    const frames: Texture[] = [];
    for (let row = 0; row < art.rows; row += 1) {
      for (let column = 0; column < art.columns; column += 1) {
        frames.push(new Texture({ source, frame: new Rectangle(column * cellWidth, row * cellHeight, cellWidth, cellHeight) }));
      }
    }
    return frames;
  }

  private pack(image: Picture): Texture {
    const [width, height] = sizeOf(image);
    const page = this.room(width + PADDING * 2, height + PADDING * 2);
    const x = page.x + PADDING;
    const y = page.y + PADDING;
    page.ctx.drawImage(image, x, y);
    page.x += width + PADDING * 2;
    page.row = Math.max(page.row, height + PADDING * 2);
    page.dirty = true;
    return new Texture({ source: page.source, frame: new Rectangle(x, y, width, height) });
  }

  private room(width: number, height: number): Page {
    for (const page of this.pages) {
      if (page.x + width <= PAGE_SIZE && page.y + height <= PAGE_SIZE) return page;
      if (width <= PAGE_SIZE && page.y + page.row + height <= PAGE_SIZE) {
        page.x = 0;
        page.y += page.row;
        page.row = 0;
        return page;
      }
    }
    const { canvas, ctx } = createCanvas(PAGE_SIZE, PAGE_SIZE);
    const source = new CanvasSource({ resource: canvas, autoGarbageCollect: false, ...MIP });
    const page: Page = { canvas, ctx, source, x: 0, y: 0, row: 0, dirty: false };
    this.pages.push(page);
    return page;
  }

  /** Weicher Schatten nach rechts unten, aus dem Umriss der Grafik auf den Boden gekippt. */
  private castShadow(art: SpriteArt): EffectSprite {
    const [imageWidth, imageHeight] = sizeOf(art.image);
    const width = imageWidth / art.scale;
    const height = imageHeight / art.scale;
    const ax = art.anchor[0] * width;
    const ay = art.anchor[1] * height;
    const pad = 10;
    const lean = 0.5;
    const flat = 0.2;
    const above = flat * (height - ay) + pad;
    const { canvas, ctx } = createCanvas(width + lean * ay + pad * 2, above + flat * ay + pad);
    ctx.setTransform(1, 0, -lean, -flat, ax + pad, above);
    ctx.drawImage(art.image, -ax, -ay, width, height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#17122e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    blurAlpha(canvas, ctx, height > 130 ? 4 : 2);
    return { texture: this.pack(canvas), unit: 1, anchorX: (ax + pad) / canvas.width, anchorY: above / canvas.height };
  }
}

/** Trefferfläche und Höhe aus einer groben Deckkraftkarte mit einem Punkt je zwei Weltpixel. */
function readOutline(art: SpriteArt): Pick<Sprite2D, 'hit' | 'top'> {
  const [imageWidth, imageHeight] = sizeOf(art.image);
  const width = Math.max(1, Math.ceil(imageWidth / art.scale / 2));
  const height = Math.max(1, Math.ceil(imageHeight / art.scale / 2));
  const { ctx } = createCanvas(width, height);
  ctx.drawImage(art.image, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i += 1) solid[i] = (data[i * 4 + 3] ?? 0) > 110 ? 1 : 0;
  const highest = Math.max(0, solid.indexOf(1));
  return {
    top: (art.anchor[1] * height - Math.floor(highest / width)) * 2,
    hit: (x, y) => {
      const px = Math.floor(x / 2 + art.anchor[0] * width);
      const py = Math.floor(y / 2 + art.anchor[1] * height);
      return px >= 0 && py >= 0 && px < width && py < height && solid[py * width + px] === 1;
    },
  };
}
