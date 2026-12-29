import { Application } from 'pixi.js';
import type { GameRenderer, PlacementCheck, PointerInfo, RendererOptions, Selection, SettlementState, SimState, TilePos } from '../core/contracts';
import { worldToTile } from '../core/iso';
import { citiesOf, playerRealm } from '../core/realm';
import { selectedUnits } from '../core/selection';
import { wrap } from '../core/torus';
import { Camera } from './Camera';
import { essentialSprites, foreseenSprites } from './essentials';
import type { Crowd, Member } from './crowd';
import { crowdIn, crowdLike, memberOf } from './crowd';
import type { GroundTextures } from './ground/GroundMesh';
import { GroundMesh, loadGroundTextures } from './ground/GroundMesh';
import { HoverTracker } from './HoverTracker';
import { InputController } from './input/InputController';
import type { ScreenPoint } from './input/screen';
import { BuildingLayer } from './layers/BuildingLayer';
import { CommandLayer } from './layers/CommandLayer';
import { CreatureLayer } from './layers/CreatureLayer';
import { NatureLayer } from './layers/NatureLayer';
import { PlacementLayer } from './layers/PlacementLayer';
import { RubbleLayer } from './layers/RubbleLayer';
import type { Frame, Layers } from './layers/scene';
import { createLayers } from './layers/scene';
import { SelectionLayer } from './layers/SelectionLayer';
import { StatusLayer } from './layers/StatusLayer';
import { StrikeLayer } from './layers/StrikeLayer';
import { UnitLayer } from './layers/UnitLayer';
import { pick, pickCommand } from './pick';
import { StrikeBook } from './strikeBook';
import { TextureStore } from './TextureStore';
import type { View } from './view';

const MAX_RESOLUTION = 3;
/** Dauerhaft langsamere Bilder als diese Zeit senken die Auflösung um eine Stufe. */
const SLOW_FRAME = 1 / 38;
const SLOW_FRAMES_ALLOWED = 150;
const FORESIGHT_SECONDS = 6;
const TOUCH_PAD = 11;
const MOUSE_PAD = 3;

/** Zuerst sieht man die eigene Hauptstadt. */
const homeOf = (state: SimState): SettlementState | undefined => citiesOf(state, playerRealm(state).id)[0];

class WorldRenderer implements GameRenderer {
  readonly camera: Camera;
  private readonly layers: Layers;
  private readonly nature: NatureLayer;
  private readonly buildings: BuildingLayer;
  private readonly rubble: RubbleLayer;
  private readonly creatures: CreatureLayer;
  private readonly strikeBook = new StrikeBook();
  private readonly units: UnitLayer;
  private readonly strikes: StrikeLayer;
  private readonly status: StatusLayer;
  private readonly plan: PlacementLayer;
  private readonly marker: SelectionLayer;
  private readonly commands: CommandLayer;
  private readonly hover = new HoverTracker();
  private readonly input: InputController;
  private readonly observer: ResizeObserver;
  private readonly view: View = { left: 0, top: 0, right: 0, bottom: 0, zoom: 1, density: 1 };
  private readonly frame: Frame;
  private ground: GroundMesh;
  private sized = false;
  private quality = MAX_RESOLUTION;
  private slowFrames = 0;
  private lastMember: Member | null = null;
  private activeCity = -1;
  private foresight = 0;

  constructor(
    private readonly app: Application, private readonly options: RendererOptions,
    private readonly store: TextureStore, private readonly textures: GroundTextures,
  ) {
    const { state, host } = options;
    this.camera = new Camera(state.map);
    this.camera.resize(host.clientWidth, host.clientHeight);
    this.visitHome(state);
    this.ground = new GroundMesh(state, textures);
    this.layers = createLayers();
    app.stage.addChild(this.ground.mesh, this.layers.world);
    this.nature = new NatureLayer(this.layers);
    this.buildings = new BuildingLayer(this.layers);
    this.rubble = new RubbleLayer(this.layers);
    this.creatures = new CreatureLayer(this.layers);
    this.units = new UnitLayer(this.layers, this.strikeBook);
    this.strikes = new StrikeLayer(this.layers, this.strikeBook);
    this.status = new StatusLayer(this.layers);
    this.plan = new PlacementLayer(this.layers);
    this.marker = new SelectionLayer(this.layers);
    this.commands = new CommandLayer(this.layers);
    this.frame = { state, store, fog: this.ground.fog, view: this.view, alpha: 0, dt: 0, time: 0, fogChanged: true, hover: null };
    this.input = new InputController(host, app.canvas, this.camera, {
      onClick: (at, additive, repeated) => this.click(at, additive, repeated),
      onBox: (from, to, additive) => {
        const { kind, ids } = this.crowdBetween(from, to);
        options.onBoxSelect(kind, ids, additive);
      },
      onContext: (at) => options.onContext(this.look(at, false, true)),
      onTap: (at) => options.onSelect(this.look(at, true), false),
    });
    this.observer = new ResizeObserver(() => { this.sized = false; });
    this.observer.observe(host);
  }

  setState(state: SimState): void {
    this.app.stage.removeChild(this.ground.mesh);
    this.ground.destroy();
    this.ground = new GroundMesh(state, this.textures);
    this.app.stage.addChildAt(this.ground.mesh, 0);
    this.frame.state = state;
    this.frame.fog = this.ground.fog;
    this.buildings.reset();
    this.creatures.reset();
    this.units.reset();
    this.strikeBook.reset();
    this.nature.invalidate();
    this.marker.selection = null;
    this.setPlacement(null);
    this.commands.reset();
    this.hover.reset();
    this.lastMember = null;
    this.visitHome(state);
  }

  setActiveCity(cityId: number): void {
    this.activeCity = cityId;
  }

  private visitHome(state: SimState): void {
    const home = homeOf(state);
    this.activeCity = home?.id ?? -1;
    if (home) this.camera.jump(state.map, home.center);
  }

  setSelection(selection: Selection | null): void {
    this.marker.selection = selection;
    this.units.selected = new Set(selectedUnits(selection));
  }

  showCommand(at: TilePos, accepted: boolean): void {
    this.commands.show(at, accepted);
  }

  setPlacement(check: PlacementCheck | null): void {
    this.plan.check = check;
    this.input.setPlacing(check !== null);
  }

  render(alpha: number, dt: number): void {
    this.watchSpeed(dt);
    this.fitToHost();
    const { frame, camera, view, app } = this;
    camera.update(dt);
    camera.view(view);
    view.density = app.renderer.resolution;
    frame.alpha = alpha;
    frame.dt = dt;
    frame.time += dt;
    const { width, height } = app.screen;
    frame.fogChanged = this.ground.update(view, width, height, frame.time, dt, this.plan.check, this.activeCity);
    this.layers.world.scale.set(view.zoom);
    this.layers.world.position.set(-view.left * view.zoom, -view.top * view.zoom);
    this.trackPointer();
    this.nature.update(frame);
    this.rubble.update(frame);
    this.buildings.update(frame);
    this.creatures.update(frame);
    this.strikeBook.update(frame.state, alpha);
    this.units.update(frame);
    this.strikes.update(frame);
    this.marker.update(frame);
    this.commands.update(frame);
    this.status.update(frame);
    this.plan.update(frame);
    this.foresee(dt);
    this.store.pump();
    app.render();
  }

  destroy(): void {
    this.input.destroy();
    this.observer.disconnect();
    this.ground.destroy();
    this.store.destroy();
    for (const source of Object.values(this.textures)) source.destroy();
    this.app.destroy({ removeView: true }, { children: true });
  }

  /** Von Zeit zu Zeit vormerken, was die Stadt als Nächstes zeigen könnte. */
  private foresee(dt: number): void {
    this.foresight -= dt;
    if (this.foresight > 0) return;
    this.foresight = FORESIGHT_SECONDS;
    const { state } = this.frame;
    this.store.wish(foreseenSprites(state));
    this.store.keepNations(new Set([...state.cities, ...state.citizens, ...state.criminals, ...state.units].map(({ nation }) => nation)));
  }

  /** `command`: Es zählt, was ein Befehl hier träfe, nicht die gewählte Einheit davor. */
  private look(point: ScreenPoint, touch = false, command = false): PointerInfo {
    const { map } = this.frame.state;
    const world = this.camera.toWorld(point.x, point.y);
    const tile = worldToTile(world.x, world.y);
    const at = { x: wrap(tile.x, map.width), y: wrap(tile.y, map.height) };
    const pad = (touch ? TOUCH_PAD : MOUSE_PAD) / this.camera.zoom;
    const target = command ? pickCommand(this.frame, world, pad, this.units.selected) : pick(this.frame, world, pad);
    return { target, at, x: point.windowX, y: point.windowY, touch };
  }

  /** Einmal je Bild, damit auch eine bewegte Welt unter ruhendem Zeiger stimmt. */
  private trackPointer(): void {
    const planning = this.plan.check !== null;
    this.hover.update(this.input.hover, planning, (at) => this.look(at, false, true), this.options.onHover);
    // Beim Bauen lenkt keine Hervorhebung von der Vorschau ab.
    const target = this.plan.check ? null : this.hover.target;
    this.frame.hover = target;
    const resting = planning ? 'crosshair' : target && target.kind !== 'tile' ? 'pointer' : 'default';
    const cursor = this.input.panning ? 'grabbing' : resting;
    const { style } = this.app.canvas;
    if (style.cursor !== cursor) style.cursor = cursor;
  }

  private click(at: ScreenPoint, additive: boolean, repeated: boolean): void {
    const info = this.look(at);
    const { target } = info;
    const first = repeated ? this.lastMember : null;
    const member = memberOf(target);
    this.lastMember = member;
    // Der zweite Klick muss dieselbe Figur treffen oder die Stelle, die sie gerade verlassen hat.
    const twice = first !== null && (!member || (member.kind === first.kind && member.id === first.id));
    const alike = twice ? crowdLike(this.frame, this.camera.view({ ...this.view }), first) : null;
    if (alike) this.options.onSelectAlike(alike.kind, alike.ids);
    else this.options.onSelect(info, additive);
  }

  private crowdBetween(from: ScreenPoint, to: ScreenPoint): Crowd {
    const { width, height } = this.app.screen;
    const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
    const a = this.camera.toWorld(clamp(Math.min(from.x, to.x), width), clamp(Math.min(from.y, to.y), height));
    const b = this.camera.toWorld(clamp(Math.max(from.x, to.x), width), clamp(Math.max(from.y, to.y), height));
    return crowdIn(this.frame, { left: a.x, top: a.y, right: b.x, bottom: b.y, zoom: this.camera.zoom, density: 1 });
  }

  /** Größe und Pixeldichte nachführen, auch nach Drehung oder Wechsel auf einen anderen Bildschirm. */
  private fitToHost(): void {
    const resolution = Math.min(window.devicePixelRatio || 1, this.quality);
    const { renderer } = this.app;
    if (this.sized && renderer.resolution === resolution) return;
    const { clientWidth, clientHeight } = this.options.host;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.sized = true;
    renderer.resize(clientWidth, clientHeight, resolution);
    this.camera.resize(clientWidth, clientHeight);
  }

  /** Schwächere Geräte zeichnen lieber flüssig in Auflösung 2 als stockend in 3. */
  private watchSpeed(dt: number): void {
    if (document.hidden || dt <= 0) return;
    this.slowFrames = Math.max(0, this.slowFrames + (dt > SLOW_FRAME ? 1 : -2));
    if (this.slowFrames < SLOW_FRAMES_ALLOWED) return;
    this.slowFrames = 0;
    const current = Math.min(window.devicePixelRatio || 1, this.quality);
    if (current > 1.5) this.quality = current > 2 ? 2 : 1.5;
  }
}

export async function createRenderer(options: RendererOptions): Promise<GameRenderer> {
  const { host, state } = options;
  const app = new Application();
  await app.init({
    preference: 'webgl',
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
    resolution: Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION),
    autoDensity: true,
    antialias: true,
    background: '#16323a',
    powerPreference: 'high-performance',
    autoStart: false,
    sharedTicker: false,
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  });
  app.ticker.stop();
  host.appendChild(app.canvas);
  const store = new TextureStore();
  const textures = await loadGroundTextures();
  await store.preload(essentialSprites(state));
  return new WorldRenderer(app, options, store, textures);
}
