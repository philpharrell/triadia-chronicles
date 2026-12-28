/** Eigene PNGs aus public/assets, die eine gemalte Grafik ersetzen. */
import { assetFiles } from 'virtual:asset-manifest';
import { BUILDING_IDS } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { ANIMAL_CELL, ANIMAL_COLUMNS } from './figures/animals';
import { unitLayout } from './figures/units';
import { CITIZEN_CELL, CITIZEN_GROW } from './figures/citizens';
import { CITIZEN_COLUMNS, OLD_SHEET } from './figures/poses';
import { DIRECTIONS } from './figures/skeleton';
import type { CropSpot } from './kit/brush';
import type { Emitter } from './kit/surface';
import { createCanvas } from './kit/surface';
import type { SpriteArt, SpriteKey } from './spriteRegistry';

/** Inhalt der optionalen JSON-Datei neben einem PNG. */
interface SpriteOverride {
  anchor?: [number, number];
  scale?: number;
  columns?: number;
  rows?: number;
  emitters?: Emitter[];
  crops?: CropSpot[];
}

/**
 * Gefundenes PNG. `resting`: Bild des laufenden Betriebs dient auch als ruhendes, nur Fahnen wehen weiter.
 * `mirrored`: Bild mit dem Eingang vorne links dient gespiegelt auch für den Eingang vorne rechts.
 */
interface Found { path: string; resting?: boolean; bare?: boolean; mirrored?: boolean }

/** Gruppe und die bis zu zwei weiteren Teile eines Schlüssels. */
export function keyParts(key: string): [string, string, string] {
  const [group = '', first = '', second = ''] = key.split('/');
  return [group, first, second];
}

const FILES = new Set<string>(assetFiles);
const exists = (path: string): boolean => FILES.has(`${path}.png`);

const RIGHT = '-right';

/** Ohne eigene Fassung gilt das nächstverwandte PNG, damit sich nie gemalte und eigene Bilder mischen. */
function find(key: SpriteKey): Found | null {
  if (!key.endsWith(RIGHT)) return related(key).find(({ path }) => exists(path)) ?? null;
  const plain = related(key.slice(0, -RIGHT.length));
  const own = plain.map((found) => ({ ...found, path: found.path + RIGHT }));
  return [...own, ...plain.map((found) => ({ ...found, mirrored: true }))].find(({ path }) => exists(path)) ?? null;
}

function related(key: string): Found[] {
  const [group, nation, detail] = keyParts(key);
  const candidates: Found[] = [{ path: key }];
  // Eine Spielart ohne eigenes Bild sieht aus wie die Hauptfassung ihres Berufs.
  if (group === 'citizen') candidates.push({ path: `citizen/${nation}/${detail.split('-')[0]}` }, { path: `citizen/${nation}` });
  // Ein verfolgender Polizist sieht aus wie der eigene Polizist, wenn es kein eigenes Bild dafür gibt.
  if (group === 'chase') candidates.push({ path: `citizen/${nation}/policeman` }, { path: `citizen/${nation}` });
  if (group === 'unlit') candidates.push({ path: `building/${nation}/${detail}`, resting: true });
  if (group === 'plantation' && detail !== 'front') {
    if (detail === 'unlit') candidates.push({ path: `plantation/${nation}/base`, resting: true });
    candidates.push({ path: `building/${nation}/plantation`, resting: detail === 'unlit', bare: true });
  }
  return candidates;
}

/** Eigenes Bild seitenverkehrt, samt Fußpunkt, Rauch und Beeten. Licht und Schrift stimmen dann nicht, dafür gibt es das eigene Bild für rechts. */
function mirror(art: SpriteArt): SpriteArt {
  const { image, anchor, emitters, crops } = art;
  const [width, height] = image instanceof HTMLImageElement ? [image.naturalWidth, image.naturalHeight] : [image.width, image.height];
  const { canvas, ctx } = createCanvas(width, height);
  ctx.setTransform(-1, 0, 0, 1, width, 0);
  ctx.drawImage(image, 0, 0);
  return {
    ...art, image: canvas, anchor: [1 - anchor[0], anchor[1]],
    emitters: emitters.map((spot) => ({ ...spot, x: -spot.x })), crops: crops.map((spot) => ({ ...spot, x: spot.y, y: spot.x })),
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  return image.decode().then(() => image);
}

/** Neun gleichmäßige Pflanzplätze für ein eigenes Plantagenbild ohne Angaben. */
const EVEN_CROPS: readonly CropSpot[] = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  .map((i) => ({ x: (i % 3) - 1, y: Math.floor(i / 3) - 1, s: 1.2, variant: i % 3 }))
  .sort((a, b) => a.x + a.y - b.x - b.y);

/** Breite in Weltpixeln und Höhe des Fußpunkts für Grafiken mit fester Größe. */
const FIXED: Record<string, readonly [number, number]> = {
  pile: [44, 27 / 38], rubble: [64, 34 / 52], crop: [40, 37 / 46], status: [36, 39 / 42], particle: [14, 0.5],
};

/** Sinnvolle Vorgaben, wenn neben dem PNG keine JSON-Datei liegt. */
function defaults(key: SpriteKey, image: HTMLImageElement): Omit<SpriteArt, 'image' | 'emitters' | 'crops'> {
  const [group, first, second] = keyParts(key);
  const { naturalWidth: width, naturalHeight: height } = image;
  if (group === 'building' || group === 'unlit' || group === 'site' || group === 'worn' || group === 'plantation' || group === 'plot') {
    const name = group === 'plantation' ? group : second.split('-')[0];
    const size = group === 'plot' ? Number(name) : BUILDINGS[BUILDING_IDS.find((id) => id === name) ?? 'smallHouse'].size;
    const scale = width / (size * 64);
    return { columns: 1, rows: 1, scale, anchor: [0.5, Math.max(0.3, 1 - (size * 16 * scale) / height)] };
  }
  if (group === 'citizen' || group === 'chase' || group === 'criminal') {
    // Bögen im früheren Format mit 14 Spalten erkennt man an ihrem Seitenverhältnis.
    const middle = (OLD_SHEET.columns * OLD_SHEET.width / OLD_SHEET.height + CITIZEN_COLUMNS * CITIZEN_CELL.width / CITIZEN_CELL.height) / 2 / DIRECTIONS;
    const old = width / height < middle;
    const cell = old ? OLD_SHEET : CITIZEN_CELL;
    const columns = old ? OLD_SHEET.columns : CITIZEN_COLUMNS;
    const scale = width / columns / cell.width / (old ? OLD_SHEET.grow * CITIZEN_GROW : CITIZEN_GROW);
    return { columns, rows: DIRECTIONS, scale, anchor: [0.5, 1 - cell.foot / cell.height] };
  }
  if (group === 'unit') return unitLayout(second, width);
  if (group === 'animal') {
    return { columns: ANIMAL_COLUMNS, rows: DIRECTIONS, scale: width / ANIMAL_COLUMNS / ANIMAL_CELL.width, anchor: [0.5, 1 - ANIMAL_CELL.foot / ANIMAL_CELL.height] };
  }
  if (group === 'terrain') return { columns: 1, rows: 1, scale: width / 512, anchor: [0, 0] };
  const fixed = group === 'marker' ? (first === 'door' ? [44, 20 / 34] as const : [70, 0.5] as const) : FIXED[group];
  if (fixed) return { columns: 1, rows: 1, scale: width / fixed[0], anchor: [0.5, fixed[1]] };
  return { columns: 1, rows: 1, scale: 4, anchor: [0.5, group === 'node' ? 0.92 : 0.78] };
}

/** Durchsichtiges Bild: Ein eigenes Plantagenbild bringt seinen Vordergrund selbst mit. */
const nothing = (): SpriteArt => ({ image: createCanvas(1, 1).canvas, columns: 1, rows: 1, scale: 1, anchor: [0.5, 0.5], emitters: [], crops: [] });

/** Das eigene PNG oder null, wenn es keins gibt oder es nicht lesbar ist. */
export async function loadOverride(key: SpriteKey): Promise<SpriteArt | null> {
  const [group, nation, detail] = keyParts(key);
  const found = find(key);
  if (!found) {
    const [part, turn = ''] = detail.split('-');
    const bases = [`plantation/${nation}/base`, `building/${nation}/plantation`].flatMap((path) => (turn ? [path, path + RIGHT] : [path]));
    const ownPlot = group === 'plantation' && part === 'front' && bases.some(exists);
    return ownPlot ? nothing() : null;
  }
  const base = `${import.meta.env.BASE_URL}assets/${found.path}`;
  try {
    const image = await loadImage(`${base}.png`);
    const extra: SpriteOverride = FILES.has(`${found.path}.json`)
      ? (await (await fetch(`${base}.json`)).json()) as SpriteOverride
      : {};
    const read: SpriteArt = { image, emitters: [], crops: group === 'plantation' ? EVEN_CROPS : [], ...defaults(key, image), ...extra };
    const art: SpriteArt = {
      ...read,
      emitters: found.resting ? read.emitters.filter(({ kind }) => kind === 'banner') : read.emitters,
      crops: found.bare ? [] : read.crops,
    };
    return { ...(found.mirrored ? mirror(art) : art), own: true };
  } catch (error) {
    console.warn(`Grafik ${found.path}.png ist nicht lesbar, die gemalte Fassung wird benutzt.`, error);
    return null;
  }
}
