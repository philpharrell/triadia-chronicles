import { Application } from 'pixi.js';
import type { GameRenderer, PointerInfo, PointTarget, RendererOptions, Selection, SimState, TilePos } from '../core/contracts';
import { worldToTile } from '../core/iso';
import { wrap } from '../core/torus';
import { NODE_VARIANTS } from '../assets/nature/nodes';
import { DECOR_KINDS } from '../assets/nature/decor';
import type { SpriteKey } from '../assets/spriteRegistry';
import { Camera } from './Camera';
import type { GroundTextures } from './ground/GroundMesh';
import { GroundMesh, loadGroundTextures } from './ground/GroundMesh';
import { HoverTracker } from './HoverTracker';
import { InputController } from './input/InputController';
import type { ScreenPoint } from './input/screen';
import { BuildingLayer, buildingKey } from './layers/BuildingLayer';
import { CommandLayer } from './layers/CommandLayer';
import { citizenKey, CreatureLayer } from './layers/CreatureLayer';
import { NatureLayer, nodeKey } from './layers/NatureLayer';
import type { Frame, Layers } from './layers/scene';
import { createLayers } from './layers/scene';
import { SelectionLayer } from './layers/SelectionLayer';
import { citizensIn, pick } from './pick';
import { TextureStore } from './TextureStore';
import type { View } from './view';

const MAX_RESOLUTION = 3;
/** Dauerhaft langsamere Bilder als diese Zeit senken die Auflösung um eine Stufe. */
const SLOW_FRAME = 1 / 38;
const SLOW_FRAMES_ALLOWED = 150;
const TOUCH_PAD = 11;
const MOUSE_PAD = 3;

function essentialSprites(state: SimState): Set<SpriteKey> {
  const keys = new Set<SpriteKey>();
  for (const kind of ['broadleaf', 'conifer', 'birch', 'rock', 'berries'] as const) {
    for (let i = 0; i < NODE_VARIANTS; i += 1) keys.add(nodeKey(kind, i / NODE_VARIANTS));
  }
  for (const kind of DECOR_KINDS) keys.add(`decor/${kind}`);
  for (const kind of ['deer', 'boar', 'rabbit'] as const) keys.add(`animal/${kind}`);
  for (const building of state.settlement.buildings) keys.add(buildingKey(building));
  for (const citizen of state.citizens) keys.add(citizenKey(citizen));
  return keys;
}

class WorldRenderer implements GameRenderer {
  readonly camera: Camera;
  private readonly layers: Layers;
  private readonly nature: NatureLayer;
  private readonly buildings: BuildingLayer;
  private readonly creatures: CreatureLayer;
  private readonly marker: SelectionLayer;
  private readonly commands: CommandLayer;
  private readonly hover = new HoverTracker();
  private readonly input: InputController;
  private readonly observer: ResizeObserver;
  private readonly view: View = { left: 0, top: 0, right: 0, bottom: 0, zoom: 1 };
  private readonly frame: Frame;
  private ground: GroundMesh;
  private sized = false;
  private quality = MAX_RESOLUTION;
  private slowFrames = 0;
  private lastCitizen: number | null = null;

  constructor(
    private readonly app: Application, private readonly options: RendererOptions,
    private readonly store: TextureStore, private readonly textures: GroundTextures,
  ) {
    const { state, host } = options;
    this.camera = new Camera(state.map);
    this.camera.resize(host.clientWidth, host.clientHeight);
    this.camera.jump(state.map, state.settlement.center);
    this.ground = new GroundMesh(state, textures);
    this.layers = createLayers();
    app.stage.addChild(this.ground.mesh, this.layers.world);
    this.nature = new NatureLayer(this.layers);
    this.buildings = new BuildingLayer(this.layers);
    this.creatures = new CreatureLayer(this.layers);
    this.marker = new SelectionLayer(this.layers);
    this.commands = new CommandLayer(this.layers);
    this.frame = { state, store, fog: this.ground.fog, view: this.view, alpha: 0, dt: 0, time: 0, fogChanged: true, hover: null };
    this.input = new InputController(host, app.canvas, this.camera, {
      onClick: (at, additive, repeated) => this.click(at, additive, repeated),
      onBox: (from, to, additive) => options.onBoxSelect(this.citizensBetween(from, to), additive),
      onContext: (at) => options.onContext(this.look(at)),
      onTap: (at) => options.onSelect(this.targetAt(at, TOUCH_PAD), false),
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
    this.nature.invalidate();
    this.marker.selection = null;
    this.commands.reset();
    this.hover.reset();
    this.lastCitizen = null;
    this.camera.jump(state.map, state.settlement.center);
  }

  setSelection(selection: Selection | null): void {
    this.marker.selection = selection;
  }

  showCommand(at: TilePos, accepted: boolean): void {
    this.commands.show(at, accepted);
  }

  render(alpha: number, dt: number): void {
    this.watchSpeed(dt);
    this.fitToHost();
    const { frame, camera, view, app } = this;
    camera.update(dt);
    camera.view(view);
    frame.alpha = alpha;
    frame.dt = dt;
    frame.time += dt;
    const { width, height } = app.screen;
    frame.fogChanged = this.ground.update(view, width, height, frame.time, dt);
    this.layers.world.scale.set(view.zoom);
    this.layers.world.position.set(-view.left * view.zoom, -view.top * view.zoom);
    this.trackPointer();
    this.nature.update(frame);
    this.buildings.update(frame);
    this.creatures.update(frame);
    this.marker.update(frame);
    this.commands.update(frame);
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

  private targetAt({ x, y }: ScreenPoint, pad = MOUSE_PAD): PointTarget {
    return pick(this.frame, this.camera.toWorld(x, y), pad / this.camera.zoom);
  }

  private look(point: ScreenPoint): PointerInfo {
    const { map } = this.frame.state;
    const world = this.camera.toWorld(point.x, point.y);
    const tile = worldToTile(world.x, world.y);
    const at = { x: wrap(tile.x, map.width), y: wrap(tile.y, map.height) };
    return { target: this.targetAt(point), at, x: point.windowX, y: point.windowY };
  }

  /** Einmal je Bild, damit auch eine bewegte Welt unter ruhendem Zeiger stimmt. */
  private trackPointer(): void {
    this.hover.update(this.input.hover, (at) => this.look(at), this.options.onHover);
    const { target } = this.hover;
    this.frame.hover = target;
    const cursor = this.input.panning ? 'grabbing' : target && target.kind !== 'tile' ? 'pointer' : 'default';
    const { style } = this.app.canvas;
    if (style.cursor !== cursor) style.cursor = cursor;
  }

  private click(at: ScreenPoint, additive: boolean, repeated: boolean): void {
    const target = this.targetAt(at);
    const first = repeated ? this.lastCitizen : null;
    this.lastCitizen = target.kind === 'citizen' ? target.id : null;
    // Der zweite Klick muss denselben Bürger treffen oder die Stelle, die er gerade verlassen hat.
    const twice = first !== null && (target.kind !== 'citizen' || target.id === first);
    if (twice) this.options.onSelectAlike(this.citizensLike(first));
    else this.options.onSelect(target, additive);
  }

  /** Alle Bürger gleichen Berufs auf dem Bildschirm. */
  private citizensLike(id: number): number[] {
    const { citizens } = this.frame.state;
    const profession = citizens.find((citizen) => citizen.id === id)?.profession;
    const alike = new Set(citizens.filter((citizen) => citizen.profession === profession).map((citizen) => citizen.id));
    return citizensIn(this.frame, this.camera.view({ ...this.view }), (other) => alike.has(other));
  }

  private citizensBetween(from: ScreenPoint, to: ScreenPoint): number[] {
    const { width, height } = this.app.screen;
    const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
    const a = this.camera.toWorld(clamp(Math.min(from.x, to.x), width), clamp(Math.min(from.y, to.y), height));
    const b = this.camera.toWorld(clamp(Math.max(from.x, to.x), width), clamp(Math.max(from.y, to.y), height));
    return citizensIn(this.frame, { left: a.x, top: a.y, right: b.x, bottom: b.y, zoom: this.camera.zoom });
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
