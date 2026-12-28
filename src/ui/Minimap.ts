import { Fog, type GameController, type SettlementState, type SimState, type TilePos, type UnitState } from '../core/contracts';
import { tileToWorld } from '../core/iso';
import { atWar } from '../core/realm';
import { wrap } from '../core/torus';
import { NATIONS } from '../data/nations';
import { el, type HudPart } from './dom';
import { fogAt } from './fogView';
import { createGroundLayer } from './minimapGround';
import { isInsideMap, minimapAspect, minimapToTile, worldBounds, wrapShifts } from './minimapMath';

const REDRAW_SECONDS = 1 / 6;
const ANIMAL_COLOR = '#6b3f22';
const CRIMINAL_COLOR = '#c0281c';
const RUBBLE_COLOR = '#7b7168';
const SITE_COLOR = '#fff6e2';
const SITE_RIM = 0.3;

export function createMinimap(game: GameController): HudPart {
  const element = el('section', 'hud-card hud-panel hud-map');
  element.id = 'hud-panel-map';
  element.setAttribute('aria-label', 'Übersichtskarte');
  const canvas = el('canvas', 'hud-map-canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Minimap. Tippen oder Ziehen bewegt die Kamera.');
  element.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D wird für die Minimap benötigt.');

  const ground = createGroundLayer();
  let cssWidth = 0;
  let cssHeight = 0;
  let scale = 1;
  let originX = 0;
  let sinceDraw = 0;

  const adopt = (state: SimState): void => {
    ground.setState(state);
    canvas.style.aspectRatio = String(minimapAspect(state.map));
  };

  const fitBackingStore = (): void => {
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const width = Math.round(cssWidth * ratio);
    const height = Math.round(cssHeight * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const bounds = worldBounds(game.state.map);
    scale = width / bounds.width;
    originX = -bounds.left * scale;
  };

  const project = (x: number, y: number): TilePos => {
    const world = tileToWorld(x, y);
    return { x: originX + world.x * scale, y: world.y * scale };
  };

  /** Danach zeichnet der Kontext direkt in Kachelkoordinaten. */
  const useTileSpace = (): void => {
    const ax = tileToWorld(1, 0);
    const ay = tileToWorld(0, 1);
    context.setTransform(ax.x * scale, ax.y * scale, ay.x * scale, ay.y * scale, originX, 0);
  };
  const usePixelSpace = (): void => context.setTransform(1, 0, 0, 1, 0, 0);

  const addCircle = ({ map }: SimState, at: TilePos, r: number): void => {
    for (const sx of wrapShifts(at.x - r, at.x + r, map.width)) {
      for (const sy of wrapShifts(at.y - r, at.y + r, map.height)) {
        context.moveTo(at.x + sx + r, at.y + sy);
        context.arc(at.x + sx, at.y + sy, r, 0, Math.PI * 2);
      }
    }
  };

  /** Stadtgebiet und der Umkreis der Außenposten. */
  const drawTerritory = (state: SimState, { id, center, nation, territory, outposts }: SettlementState, unit: number): void => {
    const color = NATIONS[nation].colors.primary;
    useTileSpace();
    context.beginPath();
    addCircle(state, center, territory);
    for (const outpost of outposts) addCircle(state, outpost, outpost.radius);
    context.globalAlpha = 0.16;
    context.fillStyle = color;
    context.fill();
    context.globalAlpha = 1;
    usePixelSpace();
    // Die gezeigte Stadt trägt den kräftigeren Rand.
    context.lineWidth = (id === game.city.id ? 1.75 : 0.9) * unit;
    context.strokeStyle = color;
    context.stroke();
  };

  const drawBuildings = ({ map }: SimState, { buildings, nation }: SettlementState): void => {
    const color = NATIONS[nation].colors.primary;
    useTileSpace();
    for (const pass of [0.45, 0]) {
      context.fillStyle = pass > 0 ? '#fff6e2' : color;
      for (const b of buildings) {
        for (const sx of wrapShifts(b.x - pass, b.x + b.size + pass, map.width)) {
          for (const sy of wrapShifts(b.y - pass, b.y + b.size + pass, map.height)) {
            context.fillRect(b.x + sx - pass, b.y + sy - pass, b.size + pass * 2, b.size + pass * 2);
            // Baustellen bleiben in der Mitte hell, so unterscheiden sie sich ohne zweite Farbe.
            if (pass > 0 || b.status !== 'site') continue;
            context.fillStyle = SITE_COLOR;
            context.fillRect(b.x + sx + SITE_RIM, b.y + sy + SITE_RIM, b.size - SITE_RIM * 2, b.size - SITE_RIM * 2);
            context.fillStyle = color;
          }
        }
      }
    }
    usePixelSpace();
  };

  const drawRubble = ({ rubble }: SimState): void => {
    useTileSpace();
    context.fillStyle = RUBBLE_COLOR;
    for (const { x, y } of rubble) context.fillRect(x + 0.1, y + 0.1, 0.8, 0.8);
    usePixelSpace();
  };

  const drawDots = (points: Iterable<TilePos>, color: string, radius: number, unit: number): void => {
    context.beginPath();
    for (const point of points) {
      const p = project(point.x, point.y);
      context.moveTo(p.x + radius * unit, p.y);
      context.arc(p.x, p.y, radius * unit, 0, Math.PI * 2);
    }
    context.fillStyle = color;
    context.fill();
  };

  /** Truppen als größere Punkte in der Farbe ihres Volkes. Wer mit dir im Krieg ist, trägt einen roten Rand. */
  const drawTroops = (state: SimState, units: readonly UnitState[], unit: number): void => {
    const player = game.realm.id;
    for (const realm of state.realms) {
      const troops = units.filter(({ realmId }) => realmId === realm.id);
      if (troops.length === 0) continue;
      drawDots(troops, atWar(state, player, realm.id) ? CRIMINAL_COLOR : '#fffaf0', 3.4, unit);
      drawDots(troops, NATIONS[realm.nation].colors.primary, 2.3, unit);
    }
  };

  /** Pulsierender Ring um eine Stadt, die angegriffen wird. */
  const drawAlarm = (at: TilePos, unit: number): void => {
    const { x, y } = project(at.x, at.y);
    const beat = (performance.now() / 900) % 1;
    context.beginPath();
    context.arc(x, y, (6 + beat * 12) * unit, 0, Math.PI * 2);
    context.globalAlpha = 1 - beat * 0.7;
    context.lineWidth = 2.5 * unit;
    context.strokeStyle = CRIMINAL_COLOR;
    context.stroke();
    context.globalAlpha = 1;
  };

  const drawViewport = (state: SimState, unit: number): void => {
    const { map } = state;
    const corners = game.camera.corners();
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    context.beginPath();
    for (const sx of wrapShifts(Math.min(...xs), Math.max(...xs), map.width)) {
      for (const sy of wrapShifts(Math.min(...ys), Math.max(...ys), map.height)) {
        corners.forEach((corner, index) => {
          const p = project(corner.x + sx, corner.y + sy);
          if (index === 0) context.moveTo(p.x, p.y);
          else context.lineTo(p.x, p.y);
        });
        context.closePath();
      }
    }
    context.lineJoin = 'round';
    context.lineWidth = 3.5 * unit;
    context.strokeStyle = 'rgba(38, 24, 14, 0.55)';
    context.stroke();
    context.lineWidth = 1.75 * unit;
    context.strokeStyle = '#fffaf0';
    context.stroke();
  };

  const draw = (dt: number): void => {
    const { state } = game;
    const { map, animals, citizens, criminals, cities, units, clock } = state;
    const player = game.realm.id;
    fitBackingStore();
    ground.refresh(state, dt);
    const unit = canvas.width / cssWidth;

    usePixelSpace();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    useTileSpace();
    context.beginPath();
    context.rect(0, 0, map.width, map.height);
    context.clip();
    context.drawImage(ground.canvas, 0, 0);
    const isSeen = (at: TilePos): boolean => fogAt(state, at) === Fog.Visible;
    const isKnown = (at: TilePos): boolean => fogAt(state, at) !== Fog.Hidden;
    // Von Nachbarn erscheint nur, was schon entdeckt ist, Figuren nur in Sichtweite.
    const shownCities = cities.map((city) => (
      city.realmId === player ? city : { ...city, buildings: city.buildings.filter(isKnown), outposts: city.outposts.filter(isKnown) }
    )).filter(({ realmId, center }) => realmId === player || isKnown(center));
    const homes = new Set(cities.filter(({ realmId }) => realmId === player).map(({ id }) => id));
    for (const city of shownCities) drawTerritory(state, city, unit);
    drawRubble(state);
    for (const city of shownCities) drawBuildings(state, city);
    drawDots(animals.filter(isSeen), ANIMAL_COLOR, 1.3, unit);
    const people = citizens.filter((citizen) => homes.has(citizen.cityId) || isSeen(citizen));
    drawDots(people, '#2b1d12', 1.9, unit);
    drawDots(people, '#fffaf0', 1.2, unit);
    drawDots(criminals.filter(isSeen), CRIMINAL_COLOR, 2, unit);
    drawTroops(state, units.filter((troop) => troop.realmId === player || isSeen(troop)), unit);
    for (const city of cities) if (homes.has(city.id) && city.alarmUntil > clock.seconds) drawAlarm(city.center, unit);
    drawViewport(state, unit);
    context.restore();
  };

  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    cssWidth = entry.contentRect.width;
    cssHeight = entry.contentRect.height;
    sinceDraw = REDRAW_SECONDS;
  });
  observer.observe(canvas);

  let dragPointer: number | null = null;
  const tileUnder = (event: PointerEvent): TilePos => {
    const box = canvas.getBoundingClientRect();
    return minimapToTile(game.state.map, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  const moveCamera = (tile: TilePos): void => {
    const { width, height } = game.state.map;
    game.camera.focus({ x: wrap(tile.x, width), y: wrap(tile.y, height) });
    sinceDraw = REDRAW_SECONDS;
  };
  const release = (event: PointerEvent): void => {
    if (event.pointerId === dragPointer) dragPointer = null;
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (dragPointer !== null || event.button !== 0) return;
    const tile = tileUnder(event);
    if (!isInsideMap(game.state.map, tile)) return;
    dragPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    moveCamera(tile);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === dragPointer) moveCamera(tileUnder(event));
  });
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);

  adopt(game.state);
  const off = game.on('stateReplaced', ({ state }) => adopt(state));

  return {
    element,
    update(dt) {
      sinceDraw += dt;
      if (cssWidth === 0 || sinceDraw < REDRAW_SECONDS) return;
      draw(sinceDraw);
      sinceDraw = 0;
    },
    destroy() {
      off();
      observer.disconnect();
    },
  };
}
