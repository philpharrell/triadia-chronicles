/** Laufzeitverträge zwischen Simulation, Darstellung und HUD. */
import type { NationId } from './catalog';
import type { AnimalState, CitizenState, MapData, SettlementState, TilePos } from './world';

export type GameSpeed = 0 | 1 | 2 | 4;

export interface PathWear {
  /** 0..1 je Kachel. */
  readonly values: Float32Array;
  /** Ein Schritt auf der Kachel. */
  stamp(x: number, y: number, amount: number): void;
  /** Tempofaktor: 1 ohne Pfad bis 1.5 auf festem Pfad. */
  speedFactor(x: number, y: number): number;
  /** Langsames Zuwachsen. */
  tick(dt: number): void;
  /** Kachelindizes, deren sichtbare Stufe sich seit dem letzten Aufruf geändert hat. */
  takeDirty(): number[];
}

export interface FogSource extends TilePos { radius: number }
export interface FogOfWar {
  /** FogCode je Kachel. */
  readonly values: Uint8Array;
  /** Steigt bei jeder Änderung. */
  readonly revision: number;
  /** Aus = alles gilt als sichtbar (nur Darstellung, Erkundung läuft weiter). */
  enabled: boolean;
  update(sources: readonly FogSource[]): void;
}

export interface SimClock { tick: number; seconds: number; speed: GameSpeed }

/** Gesamter Zustand. Nur src/sim und die Simulationsmodule schreiben, Darstellung und HUD lesen. */
export interface SimState {
  readonly map: MapData;
  readonly wear: PathWear;
  readonly fog: FogOfWar;
  settlement: SettlementState;
  readonly animals: AnimalState[];
  readonly citizens: CitizenState[];
  readonly clock: SimClock;
}

export interface SimContext { state: SimState; rng: () => number; nextId: () => number }
export interface SimSystem { tick(dt: number): void }

/** Genau ein Ziel unter dem Zeiger. */
export type PointTarget =
  | { kind: 'tile'; x: number; y: number }
  | { kind: 'node'; id: number }
  | { kind: 'building'; id: number }
  | { kind: 'animal'; id: number }
  | { kind: 'citizen'; id: number };

/** `citizens` steht für eine Gruppe aus mindestens zwei Bürgern. */
export type Selection = PointTarget | { kind: 'citizens'; ids: readonly number[] };

/** Bürgersystem mit Befehlen des Spielers. */
export interface WalkerSystem extends SimSystem {
  /**
   * Schickt Bürger zum Ziel: Boden, Rohstoff (dort kurz arbeiten), Gebäude (zur Tür) oder Tier (zu dessen Stelle).
   * Gruppen verteilen sich um das Ziel. Wirkt auch während der Pause ab dem nächsten Schritt.
   * Liefert, wie viele Bürger das Ziel erreichen können und losgehen.
   */
  command(ids: readonly number[], target: PointTarget): number;
}

export interface CameraView {
  /** Bildmitte in Kachelkoordinaten, auf den Torus gewickelt. */
  readonly center: TilePos;
  readonly zoom: number;
  /** Vier Bildschirmecken (oben links im Uhrzeigersinn) als ungewickelte Kachelkoordinaten nahe `center`. */
  corners(): [TilePos, TilePos, TilePos, TilePos];
  /** Weiche Fahrt auf kürzestem Torusweg. */
  focus(pos: TilePos, zoom?: number): void;
  zoomBy(factor: number): void;
}

export interface GameRenderer {
  readonly camera: CameraView;
  setState(state: SimState): void;
  setSelection(selection: Selection | null): void;
  /** Kurz sichtbare Zielmarke nach einem Laufbefehl. */
  showCommand(at: TilePos, accepted: boolean): void;
  /** alpha 0..1 zwischen den letzten zwei Simulationsschritten, dt in echten Sekunden. */
  render(alpha: number, dt: number): void;
  destroy(): void;
}

export interface RendererOptions {
  host: HTMLElement;
  state: SimState;
  /** Linksklick oder Tippen. `additive`: Umschalt gehalten. */
  onSelect(target: PointTarget, additive: boolean): void;
  /** Auswahlrahmen losgelassen, auch leer. Enthält sichtbare Bürger im Rahmen. */
  onBoxSelect(citizenIds: readonly number[], additive: boolean): void;
  /** Doppelklick auf einen Bürger: alle Bürger gleichen Berufs auf dem Bildschirm. */
  onSelectAlike(citizenIds: readonly number[]): void;
  /** Rechtsklick (auch Ctrl-Klick auf dem Mac). x und y in CSS-Pixeln des Fensters. */
  onContext(info: PointerInfo): void;
  /** Zeiger über der Welt, null beim Verlassen, Ziehen oder bei Touch. */
  onHover(info: PointerInfo | null): void;
}

export interface PointerInfo {
  target: PointTarget;
  /** Kachelposition unter dem Zeiger. */
  at: TilePos;
  x: number;
  y: number;
}

export interface GameEvents {
  stateReplaced: { state: SimState };
  speedChanged: { speed: GameSpeed };
  nationChanged: { nation: NationId };
  selectionChanged: { selection: Selection | null };
  fogChanged: { enabled: boolean };
  hoverChanged: { info: PointerInfo | null };
  /** Rechtsklick ohne ausgewählte Bürger: HUD zeigt ein Kontextmenü. */
  contextRequested: { info: PointerInfo };
  notice: { text: string; at: TilePos | null; tone: 'info' | 'warn' };
}

/** Einzige Schnittstelle, über die das HUD das Spiel steuert. */
export interface GameController {
  readonly state: SimState;
  readonly camera: CameraView;
  readonly selection: Selection | null;
  on<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): () => void;
  setSpeed(speed: GameSpeed): void;
  setNation(nation: NationId): void;
  setFogEnabled(enabled: boolean): void;
  select(selection: Selection | null): void;
  /** Schickt die ausgewählten Bürger, ohne Auswahl den nächstgelegenen Bürger. */
  command(target: PointTarget): void;
  /** Neue Zufallswelt. */
  newWorld(): void;
}

export interface Hud {
  /** Einmal pro Frame, dt in echten Sekunden. HUD drosselt teure Teile selbst. */
  update(dt: number): void;
  destroy(): void;
}
