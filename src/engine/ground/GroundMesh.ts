import { BufferImageSource, CanvasSource, ImageSource, Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js';
import type { PlacementCheck, SettlementState, SimState } from '../../core/contracts';
import { playerRealm } from '../../core/realm';
import { torusDistance, wrap } from '../../core/torus';
import { worldToTile } from '../../core/iso';
import { resolve } from '../../assets/spriteRegistry';
import type { TerrainTexture } from '../../assets/nature/terrain';
import { TERRAIN_TILES } from '../../assets/nature/terrain';
import { rgb } from '../../assets/kit/color';
import { NATIONS } from '../../data/nations';
import type { View } from '../view';
import { FogField } from './FogField';
import { buildGroundData, buildNoise, NOISE_SIZE } from './groundData';
import { GROUND_FRAGMENT, GROUND_VERTEX, MAX_TERRITORIES } from './groundShader';
import { WearField } from './WearField';

type Pixels = 'rgba8unorm' | 'r8unorm';

const dataSource = (resource: Uint8Array, width: number, height: number, format: Pixels): BufferImageSource =>
  new BufferImageSource({
    resource, width, height, format, alphaMode: 'no-premultiply-alpha', addressMode: 'repeat', scaleMode: 'linear',
    autoGarbageCollect: false,
  });

function paintedSource(image: HTMLCanvasElement | HTMLImageElement): CanvasSource | ImageSource {
  const options = {
    addressMode: 'repeat', scaleMode: 'linear', mipmapFilter: 'linear', autoGenerateMipmaps: true, maxAnisotropy: 4, autoGarbageCollect: false,
  } as const;
  return image instanceof HTMLCanvasElement
    ? new CanvasSource({ resource: image, ...options })
    : new ImageSource({ resource: image, ...options });
}

export type GroundTextures = Record<TerrainTexture, CanvasSource | ImageSource>;

export async function loadGroundTextures(): Promise<GroundTextures> {
  const load = async (name: TerrainTexture): Promise<CanvasSource | ImageSource> => paintedSource((await resolve(`terrain/${name}`)).image);
  return {
    grass: await load('grass'), meadow: await load('meadow'), forest: await load('forest'),
    sand: await load('sand'), rock: await load('rock'), path: await load('path'),
  };
}

/** Deutlichkeit der Grenze aller Städte außer der gewählten. */
const QUIET = 0.5;

const vector = (values: readonly number[]): Float32Array => new Float32Array(values);

/** Der gesamte Boden als ein bildschirmfüllendes Rechteck. */
export class GroundMesh {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  readonly fog: FogField;
  private readonly wear: WearField;
  private readonly owned: BufferImageSource[];
  private readonly fogSource: BufferImageSource;
  private readonly wearSource: BufferImageSource;
  private readonly uniforms;
  private readonly shader: Shader;
  /** Hervorhebung des Hoheitsgebiets im Baumodus, 0..1. */
  private focus = 0;

  constructor(private readonly state: SimState, textures: GroundTextures) {
    const { map } = state;
    const data = buildGroundData(map);
    this.fog = new FogField(map, state.fog);
    this.wear = new WearField(map, state.wear);
    const cover = dataSource(data.cover, data.width, data.height, 'rgba8unorm');
    const extra = dataSource(data.extra, data.width, data.height, 'rgba8unorm');
    const noise = dataSource(buildNoise(), NOISE_SIZE, NOISE_SIZE, 'rgba8unorm');
    this.fogSource = dataSource(this.fog.pixels, map.width, map.height, 'rgba8unorm');
    this.wearSource = dataSource(this.wear.pixels, this.wear.width, this.wear.height, 'r8unorm');
    this.owned = [cover, extra, noise, this.fogSource, this.wearSource];
    // Ganze Wiederholungen je Karte, sonst gäbe es an der Torusnaht eine Kante.
    const repeat = (tiles: number): Float32Array => vector([Math.max(1, Math.round(map.width / tiles)), Math.max(1, Math.round(map.height / tiles))]);
    this.uniforms = new UniformGroup({
      uView: { value: vector([0, 0, 1, 1]), type: 'vec4<f32>' },
      uScreen: { value: vector([1, 1]), type: 'vec2<f32>' },
      uMap: { value: vector([map.width, map.height]), type: 'vec2<f32>' },
      uDetailRepeat: { value: repeat(TERRAIN_TILES), type: 'vec2<f32>' },
      uBroadRepeat: { value: repeat(TERRAIN_TILES * 2.6), type: 'vec2<f32>' },
      uNoiseRepeat: { value: repeat(18), type: 'vec2<f32>' },
      uTime: { value: 0, type: 'f32' },
      uCities: { value: new Float32Array(MAX_TERRITORIES * 4), type: 'vec4<f32>', size: MAX_TERRITORIES },
      uCityColors: { value: new Float32Array(MAX_TERRITORIES * 4), type: 'vec4<f32>', size: MAX_TERRITORIES },
      uFocus: { value: 0, type: 'f32' },
      uFounding: { value: 0, type: 'f32' },
    });
    this.shader = Shader.from({
      gl: { vertex: GROUND_VERTEX, fragment: GROUND_FRAGMENT, name: 'triadia-ground', preferredFragmentPrecision: 'highp' },
      resources: {
        ground: this.uniforms,
        uCover: cover, uExtra: extra, uNoise: noise, uFog: this.fogSource, uWear: this.wearSource,
        uGrass: textures.grass, uMeadow: textures.meadow, uForest: textures.forest,
        uSand: textures.sand, uRock: textures.rock, uPath: textures.path,
      },
    });
    const geometry = new MeshGeometry({
      positions: vector([0, 0, 1, 0, 1, 1, 0, 1]),
      uvs: vector([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    this.mesh = new Mesh({ geometry, shader: this.shader });
  }

  /** Gibt zurück, ob sich der Nebel gerade verändert. */
  update(view: View, width: number, height: number, time: number, dt: number, plan: PlacementCheck | null, activeCity: number): boolean {
    const { uniforms } = this.uniforms;
    uniforms.uView.set([(view.left + view.right) / 2, (view.top + view.bottom) / 2, view.right - view.left, view.bottom - view.top]);
    uniforms.uScreen.set([width, height]);
    uniforms.uTime = time;
    this.focus += ((plan ? 1 : 0) - this.focus) * (1 - Math.exp(-dt * 9));
    uniforms.uFocus = this.focus;
    // Beim Ausblenden nach dem Bauen bleibt die letzte Ansicht stehen.
    if (plan) uniforms.uFounding = plan.founderId === null ? 0 : 1;
    this.borders(view, plan?.cityId ?? activeCity, activeCity);
    if (this.wear.update(dt)) this.wearSource.update();
    const changing = this.fog.update(dt);
    if (changing) this.fogSource.update();
    return changing;
  }

  /** Grenzen aller Städte, die der Spieler kennt. Die eigenen kennt er immer. */
  private borders(view: View, focused: number, active: number): void {
    const { state, fog } = this;
    const { map } = state;
    const home = playerRealm(state).id;
    const known = state.cities.filter(({ realmId, center, territory }) => territory > 0
      && (realmId === home || !fog.isHidden(Math.floor(wrap(center.x, map.width)), Math.floor(wrap(center.y, map.height)))));
    if (known.length > MAX_TERRITORIES) {
      const middle = worldToTile((view.left + view.right) / 2, (view.top + view.bottom) / 2);
      const far = ({ center }: SettlementState): number => torusDistance(map, center, middle);
      known.sort((a, b) => far(a) - far(b));
    }
    const { uCities, uCityColors } = this.uniforms.uniforms;
    uCities.fill(0);
    known.slice(0, MAX_TERRITORIES).forEach(({ id, center, territory, nation }, i) => {
      const [r, g, b] = rgb(NATIONS[nation].colors.primary);
      uCities.set([center.x, center.y, territory, id === active ? 1 : QUIET], i * 4);
      uCityColors.set([r / 255, g / 255, b / 255, id === focused ? 1 : 0], i * 4);
    });
  }

  destroy(): void {
    // Pixi behält die Geometrie eines Mesh, ihre Puffer müssen ausdrücklich weg.
    const { geometry } = this.mesh;
    this.mesh.destroy();
    geometry.destroy(true);
    this.shader.destroy();
    for (const source of this.owned) source.destroy();
  }
}
