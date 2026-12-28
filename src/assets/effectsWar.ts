/** Kleinteile für Truppen: Geschosse, Treffer, Abzeichen und Bodenmarken. Hell Gemaltes färbt die Engine ein. */
import type { Surface } from './kit/surface';
import { createSurface, dab, line, poly } from './kit/surface';

export type WarKey = 'arrow' | 'bolt' | 'stone' | 'ball' | 'bomb' | 'glob' | 'orb' | 'flask' | 'spark' | 'petal' | 'slash'
  | 'mark/own' | 'mark/foreign' | 'mark/foe' | 'rank' | 'bar' | 'barFill' | 'step' | 'aim';

const DARK = '#3a2430';

/** Geschosse zeigen nach rechts. */
function dart(length: number, shaft: string, feather: string, heavy: boolean): Surface {
  const s = createSurface(length + 12, 14, length / 2 + 6, 7, 5);
  const { ctx } = s;
  const tail = -length / 2;
  const tip = length / 2;
  line(ctx, [[tail, 0], [tip - 3, 0]], DARK, heavy ? 3.6 : 2.8);
  line(ctx, [[tail, 0], [tip - 3, 0]], shaft, heavy ? 2 : 1.4);
  poly(ctx, [[tip + 1.4, 0], [tip - 5.4, -3.4], [tip - 4, 0], [tip - 5.4, 3.4]], DARK);
  poly(ctx, [[tip, 0], [tip - 4.4, -2.2], [tip - 3.4, 0], [tip - 4.4, 2.2]], '#e6ecf2');
  for (const side of [-1, 1]) {
    poly(ctx, [[tail - 2.6, side * 4], [tail + 5, side * 0.4], [tail + 1.6, 0], [tail - 2.4, side * 0.6]], DARK);
    poly(ctx, [[tail - 1.6, side * 3], [tail + 3.4, side * 0.6], [tail - 0.8, side * 0.7]], feather);
  }
  return s;
}

function lump(radius: number, rim: string, body: string, light: string): Surface {
  const s = createSurface(radius * 2 + 6, radius * 2 + 6, radius + 3, radius + 3, 5);
  dab(s.ctx, 0, 0, radius + 1, radius + 1, 0, rim);
  dab(s.ctx, 0, 0, radius, radius, 0, body);
  dab(s.ctx, -radius * 0.32, -radius * 0.36, radius * 0.46, radius * 0.34, -0.5, light);
  return s;
}

function bomb(): Surface {
  const s = lump(6, '#241c2c', '#4a4258', '#8d86a4');
  line(s.ctx, [[2.6, -4.6], [5, -7]], '#e8d6a8', 1.6);
  dab(s.ctx, 5.4, -7, 2, 2, 0, '#ff9d2e');
  dab(s.ctx, 5.4, -7, 1, 1, 0, '#fff6c4');
  return s;
}

/** Leuchtkugel mit weichem Hof. */
function orb(): Surface {
  const s = createSurface(36, 36, 18, 18, 3);
  const fill = s.ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(0.28, 'rgba(255,255,255,0.95)');
  fill.addColorStop(0.42, 'rgba(255,255,255,0.42)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  s.ctx.fillStyle = fill;
  s.ctx.fillRect(-18, -18, 36, 36);
  return s;
}

function flask(): Surface {
  const s = createSurface(20, 22, 10, 13, 5);
  const { ctx } = s;
  line(ctx, [[0, -2], [0, -9]], '#6b6672', 5);
  dab(ctx, 0, 0, 6.8, 6.6, 0, '#6b6672');
  line(ctx, [[0, -2], [0, -8.4]], '#f4f8ff', 3);
  dab(ctx, 0, 0, 5.8, 5.6, 0, '#ffffff');
  dab(ctx, 0, -9, 2.4, 1.6, 0, '#a8a0a0');
  return s;
}

function spark(): Surface {
  const s = createSurface(18, 8, 5, 4, 5);
  poly(s.ctx, [[-4, 0], [0, -2], [12, 0], [0, 2]], '#ffffff');
  return s;
}

function petal(): Surface {
  const s = createSurface(14, 10, 7, 5, 5);
  poly(s.ctx, [[-6, 0], [-1, -3.8], [5, -1.6], [6, 0.6], [1, 3.6]], '#b8527e');
  poly(s.ctx, [[-4.8, 0], [-0.8, -2.8], [4, -1], [4.8, 0.6], [0.8, 2.6]], '#ffb8d6');
  dab(s.ctx, 0.4, -0.8, 2, 0.8, -0.3, '#fff0f6');
  return s;
}

/** Bogen eines Hiebs, die Öffnung zeigt nach links. */
function slash(): Surface {
  const s = createSurface(30, 38, 11, 19, 4);
  for (const [grow, color] of [[1.6, 'rgba(255,214,140,0.5)'], [0, '#ffffff']] as const) {
    s.ctx.fillStyle = color;
    s.ctx.beginPath();
    s.ctx.moveTo(-4 - grow, -15 - grow);
    s.ctx.quadraticCurveTo(22 + grow * 2, 0, -4 - grow, 15 + grow);
    s.ctx.quadraticCurveTo(12 - grow, 0, -4 - grow, -15 - grow);
    s.ctx.fill();
  }
  return s;
}

/** Eigene Truppen stehen auf einer ruhigen Scheibe. */
function ownMark(): Surface {
  const s = createSurface(36, 22, 18, 11, 4);
  const { ctx } = s;
  dab(ctx, 0, 0, 14, 7.3, 0, '#ffffff');
  ctx.globalCompositeOperation = 'destination-out';
  dab(ctx, 0, 0, 11.6, 5.9, 0, 'rgba(0,0,0,0.62)');
  ctx.globalCompositeOperation = 'destination-over';
  dab(ctx, 0, 0, 15.2, 8.2, 0, 'rgba(20,14,24,0.3)');
  return s;
}

/** Fremde Truppen: vier getrennte Bögen mit Zacken nach außen. */
function foreignMark(): Surface {
  const s = createSurface(46, 30, 23, 15, 4);
  const { ctx } = s;
  for (const [grow, color] of [[1.1, 'rgba(20,14,24,0.5)'], [0, '#ffffff']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4 + grow * 1.6;
    for (let i = 0; i < 4; i += 1) {
      const middle = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.6, 7.1, 0, middle - 0.56, middle + 0.56);
      ctx.stroke();
      const [x, y] = [Math.cos(middle), Math.sin(middle)];
      const wide = 3.2 + grow;
      poly(ctx, [[x * 13 - y * wide, y * 6.8 + x * wide * 0.6], [x * (19 + grow), y * (10.8 + grow)], [x * 13 + y * wide, y * 6.8 - x * wide * 0.6]], color);
    }
  }
  return s;
}

/** Roter Saum im Krieg, liegt unter der Marke. */
function foeMark(): Surface {
  const s = createSurface(52, 32, 26, 16, 3);
  s.ctx.save();
  s.ctx.scale(1, 0.56);
  const fill = s.ctx.createRadialGradient(0, 0, 10, 0, 0, 25);
  fill.addColorStop(0, 'rgba(226,64,40,0.2)');
  fill.addColorStop(0.5, 'rgba(226,64,40,0.72)');
  fill.addColorStop(1, 'rgba(226,64,40,0)');
  s.ctx.fillStyle = fill;
  s.ctx.fillRect(-26, -28, 52, 56);
  s.ctx.restore();
  return s;
}

function rank(): Surface {
  const s = createSurface(16, 16, 8, 8, 6);
  const shape = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 ? r * 0.5 : r;
    return [Math.cos(a) * d, Math.sin(a) * d];
  });
  poly(s.ctx, shape(7.4), '#3a2622');
  poly(s.ctx, shape(5.4), '#ffffff');
  return s;
}

export const BAR_WIDTH = 24;
/** Lebensbalken. Die Füllung beginnt am Ursprung, damit die Engine sie von links kürzen kann. */
function bar(fill: boolean): Surface {
  const s = createSurface(BAR_WIDTH + 6, 9, fill ? 0 : BAR_WIDTH / 2 + 3, 4.5, 4);
  if (fill) {
    s.ctx.fillStyle = '#d0d0d0';
    s.ctx.fillRect(0, -1.6, BAR_WIDTH, 3.2);
    s.ctx.fillStyle = '#ffffff';
    s.ctx.fillRect(0, -1.6, BAR_WIDTH, 1.6);
    return s;
  }
  const half = BAR_WIDTH / 2;
  line(s.ctx, [[-half, 0], [half, 0]], 'rgba(44,26,30,0.92)', 5.6);
  line(s.ctx, [[-half + 1, 0], [half - 1, 0]], '#6d5650', 3.2);
  return s;
}

/** Punkt des Patrouillenwegs. */
function step(): Surface {
  const s = createSurface(12, 8, 6, 4, 4);
  dab(s.ctx, 0, 0, 4.4, 2.6, 0, 'rgba(64,36,20,0.55)');
  dab(s.ctx, 0, 0, 3.2, 1.8, 0, '#ffe9a6');
  return s;
}

/** Angriffsziel: vier Winkel um die Mitte. */
function aim(): Surface {
  const s = createSurface(46, 28, 23, 14, 4);
  for (const [width, color] of [[4.6, 'rgba(64,20,16,0.6)'], [2.5, '#ff7a4e']] as const) {
    for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) line(s.ctx, [[x * 19, y * 3], [x * 11, y * 7.6], [x * 7, y * 5.2]], color, width);
  }
  return s;
}

const PAINT: Record<WarKey, () => Surface> = {
  arrow: () => dart(20, '#d9a05c', '#e8553c', false),
  bolt: () => dart(15, '#8a5a34', '#7cc05a', true),
  stone: () => lump(6.4, '#4d4858', '#9a95a6', '#d8d4de'),
  ball: () => lump(4.8, '#1c1822', '#3c3846', '#8d88a0'),
  bomb,
  glob: () => lump(6, '#6a7c1e', '#b8d83e', '#f2ffb0'),
  orb, flask, spark, petal, slash,
  'mark/own': ownMark, 'mark/foreign': foreignMark, 'mark/foe': foeMark,
  rank, bar: () => bar(false), barFill: () => bar(true), step, aim,
};

export const isWarKey = (key: string): key is WarKey => key in PAINT;
export const paintWar = (key: WarKey): Surface => PAINT[key]();
