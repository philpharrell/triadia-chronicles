import { createRng } from '../../core/random';
import type { Rgb } from '../kit/color';
import { css, jitter, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { createCanvas, dab, line } from '../kit/surface';

export const TERRAIN_TEXTURES = ['grass', 'meadow', 'forest', 'sand', 'rock', 'path'] as const;
export type TerrainTexture = (typeof TERRAIN_TEXTURES)[number];

/** Kantenlänge einer nahtlosen Bodentextur in Kacheln und Pixeln. */
export const TERRAIN_TILES = 8;
export const TERRAIN_PIXELS = 1024;

/**
 * Pinsel für kachelbare Bodentexturen. Die Textur liegt im Kachelraum, gezeichnet wird aber in
 * Weltpixeln, damit Halme und Steine im fertigen isometrischen Bild aufrecht stehen.
 */
class TileBrush {
  constructor(readonly ctx: Ctx, readonly rng: () => number) {}

  scatter(count: number, reach: number, draw: (rng: () => number) => void): void {
    const size = TERRAIN_PIXELS;
    const k = size / TERRAIN_TILES / 64;
    const margin = reach * k * 4;
    for (let i = 0; i < count; i += 1) {
      const u = this.rng() * size;
      const v = this.rng() * size;
      // Jede Kopie über den Rand muss dieselben Zufallszahlen sehen.
      const seed = Math.floor(this.rng() * 0xffffffff);
      for (const ox of [-size, 0, size]) {
        if (u + ox < -margin || u + ox > size + margin) continue;
        for (const oy of [-size, 0, size]) {
          if (v + oy < -margin || v + oy > size + margin) continue;
          this.ctx.setTransform(k, -k, k * 2, k * 2, u + ox, v + oy);
          draw(createRng(seed));
        }
      }
    }
  }

  fill(color: string): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, TERRAIN_PIXELS, TERRAIN_PIXELS);
  }

  /** Große weiche Farbflecken wie nass in nass gemalt. */
  wash(count: number, radius: number, colors: readonly (string | Rgb)[], alpha: number): void {
    this.scatter(count, radius, (rng) => {
      const color = colors[Math.floor(rng() * colors.length)] ?? '#888888';
      const r = radius * (0.5 + rng() * 0.6);
      const fill = this.ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      fill.addColorStop(0, css(color, alpha));
      fill.addColorStop(1, css(color, 0));
      this.ctx.save();
      this.ctx.scale(1, 0.55);
      this.ctx.fillStyle = fill;
      this.ctx.fillRect(-r, -r, r * 2, r * 2);
      this.ctx.restore();
    });
  }

  blades(count: number, height: number, color: string, alpha: number): void {
    this.scatter(count, height + 4, (rng) => {
      const { ctx } = this;
      const tone = lit(jitter(color, 0.13, rng), 0.42 + rng() * 0.38);
      for (let i = 0; i < 3; i += 1) {
        const x = (i - 1) * 1.7 + rng();
        const h = height * (0.6 + rng() * 0.6);
        const lean = (rng() - 0.42) * h * 0.8;
        ctx.strokeStyle = css(tone, alpha);
        ctx.lineWidth = 0.7 + rng() * 0.6;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + lean * 0.2, -h * 0.6, x + lean, -h);
        ctx.stroke();
      }
    });
  }

  stones(count: number, radius: number, color: string): void {
    this.scatter(count, radius * 2, (rng) => {
      const r = radius * (0.35 + rng() * 0.65);
      const tone = jitter(color, 0.12, rng);
      const turn = (rng() - 0.5) * 0.5;
      dab(this.ctx, r * 0.25, r * 0.28, r * 1.08, r * 0.62, turn, 'rgba(44,28,48,0.34)');
      dab(this.ctx, 0, 0, r, r * 0.6, turn, css(lit(tone, 0.3)));
      dab(this.ctx, -r * 0.1, -r * 0.1, r * 0.86, r * 0.46, turn, css(lit(tone, 0.62)));
      dab(this.ctx, -r * 0.28, -r * 0.22, r * 0.4, r * 0.18, turn, css(lit(tone, 0.95), 0.8));
    });
  }

  specks(count: number, radius: number, colors: readonly string[], alpha: number): void {
    this.scatter(count, radius * 2, (rng) => {
      const color = colors[Math.floor(rng() * colors.length)] ?? '#ffffff';
      dab(this.ctx, 0, 0, radius * (0.4 + rng() * 0.7), radius * (0.25 + rng() * 0.35), rng() * 3, css(jitter(color, 0.1, rng), alpha));
    });
  }
}

const PAINT: Record<TerrainTexture, (brush: TileBrush) => void> = {
  grass: (b) => {
    b.fill('#86ab4c');
    b.wash(90, 60, ['#74a04a', '#9aba56', '#6b9a4e', '#a5bd5c'], 0.42);
    b.wash(160, 22, ['#7aa648', '#93b652', '#6f9c49'], 0.34);
    b.blades(2300, 4.4, '#7da348', 0.42);
    b.blades(500, 6, '#a3c25a', 0.5);
    b.specks(260, 1.2, ['#c9d77c', '#5f8f45'], 0.5);
  },
  meadow: (b) => {
    b.fill('#9bb950');
    b.wash(90, 56, ['#b3c65b', '#88b04c', '#c2c766', '#92b851'], 0.42);
    b.blades(2000, 5.4, '#94b64d', 0.46);
    b.blades(620, 7.6, '#c0cc63', 0.55);
    b.scatter(300, 4, (rng) => {
      const petal = ['#fff6e4', '#ffd85e', '#f3a3b8', '#b9a6f0', '#fff6e4'][Math.floor(rng() * 5)] ?? '#ffffff';
      for (let i = 0; i < 4; i += 1) dab(b.ctx, Math.cos(i * 1.57) * 0.95, Math.sin(i * 1.57) * 0.75, 0.85, 0.6, i, css(petal));
      dab(b.ctx, 0, 0, 0.6, 0.5, 0, '#e8a92f');
    });
  },
  forest: (b) => {
    b.fill('#6b8746');
    b.wash(110, 46, ['#59763f', '#7d8a49', '#6a6a3e', '#527243'], 0.46);
    b.wash(80, 20, ['#806f45', '#5a7440'], 0.36);
    b.blades(1000, 4.4, '#64863f', 0.42);
    b.scatter(1100, 3, (rng) => {
      const tone = ['#a9783c', '#8a6a3a', '#c39345', '#6f8a42', '#94603a'][Math.floor(rng() * 5)] ?? '#8a6a3a';
      const angle = rng() * 3;
      dab(b.ctx, 0.3, 0.4, 1.8, 0.8, angle, 'rgba(36,28,42,0.25)');
      dab(b.ctx, 0, 0, 1.6, 0.7, angle, css(lit(jitter(tone, 0.14, rng), 0.4 + rng() * 0.35), 0.8));
    });
    b.scatter(70, 9, (rng) => line(b.ctx, [[-5 * rng() - 2, 0], [0, rng() * 2 - 1], [5, rng() * 3 - 1]], 'rgba(92,62,44,0.6)', 0.9));
  },
  sand: (b) => {
    b.fill('#e2cb93');
    b.wash(100, 50, ['#ecd9a6', '#d5b97d', '#e8cf98', '#dcc08a'], 0.42);
    b.scatter(280, 14, (rng) => {
      const w = 8 + rng() * 9;
      b.ctx.strokeStyle = css(rng() > 0.5 ? '#f6e7bd' : '#c9ab72', 0.36);
      b.ctx.lineWidth = 0.9;
      b.ctx.beginPath();
      b.ctx.moveTo(-w, 0);
      b.ctx.quadraticCurveTo(0, -2 - rng() * 2, w, rng());
      b.ctx.stroke();
    });
    b.specks(1700, 0.7, ['#b9965f', '#fff3cf', '#c9a873'], 0.5);
    b.stones(46, 2, '#c4b096');
  },
  rock: (b) => {
    b.fill('#a69f92');
    b.wash(100, 44, ['#b8b0a0', '#928d88', '#a3a48a', '#9a94a0'], 0.46);
    b.scatter(130, 24, (rng) => {
      const r = 8 + rng() * 9;
      const points = Array.from({ length: 7 }, (_, i): [number, number] => {
        const a = (i / 7) * Math.PI * 2;
        const k = r * (0.7 + rng() * 0.4);
        return [Math.cos(a) * k, Math.sin(a) * k * 0.52];
      });
      const trace = (dx: number, dy: number, color: string): void => {
        b.ctx.fillStyle = color;
        b.ctx.beginPath();
        points.forEach(([x, y], i) => (i ? b.ctx.lineTo(x + dx, y + dy) : b.ctx.moveTo(x + dx, y + dy)));
        b.ctx.fill();
      };
      const tone = jitter('#b0a99e', 0.1, rng);
      trace(1, 1.4, 'rgba(50,38,60,0.3)');
      trace(0, 0, css(lit(tone, 0.42), 0.85));
      trace(-0.7, -0.8, css(lit(tone, 0.68), 0.7));
    });
    b.stones(260, 2.6, '#a8a1a6');
    b.blades(170, 4.2, '#86a34f', 0.7);
  },
  path: (b) => {
    b.fill('#b98e60');
    b.wash(110, 36, ['#c79d6b', '#a57c52', '#c2935f', '#ad865f'], 0.46);
    b.wash(160, 11, ['#8f6a49', '#d3ad7b'], 0.3);
    b.specks(1500, 0.9, ['#8a6546', '#ddbb88', '#9c7550'], 0.55);
    b.stones(210, 2.1, '#bda68b');
  },
};

export function paintTerrain(name: TerrainTexture): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(TERRAIN_PIXELS, TERRAIN_PIXELS);
  ctx.lineCap = 'round';
  PAINT[name](new TileBrush(ctx, createRng(name.length * 401 + name.charCodeAt(1))));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

/** Mittlere Farbe je Boden, von Minikarte oder Ersatzdarstellungen nutzbar. */
export const TERRAIN_TONES: Record<TerrainTexture, Rgb> = {
  grass: [134, 171, 76], meadow: [160, 188, 84], forest: mix('#6b8746', '#59763f', 0.4), sand: [226, 203, 147], rock: [166, 159, 146], path: [185, 142, 96],
};
