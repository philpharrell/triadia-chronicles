import { createRenderer } from '../engine/createRenderer';
import { Simulation } from '../sim/Simulation';
import { createHud } from '../ui/createHud';
import { CONFIG } from './Config';
import type {
  CameraView, GameController, GameEvents, GameRenderer, GameSpeed, Hud, NationId, PointerInfo, PointTarget,
  Selection, SimState,
} from './contracts';
import { EventBus } from './EventBus';
import { groupSelection, nearestCitizen, selectedCitizens, targetPosition } from './selection';

/** Verbindet Simulation, Darstellung und HUD und treibt die Hauptschleife. */
export class GameEngine implements GameController {
  private readonly bus = new EventBus<GameEvents>();
  private hud: Hud | null = null;
  private current: Selection | null = null;
  private accumulator = 0;
  private lastTime = 0;
  private frame = 0;

  private constructor(private simulation: Simulation, private readonly renderer: GameRenderer) {}

  static async start(gameHost: HTMLElement, hudHost: HTMLElement, seed: number): Promise<GameEngine> {
    const simulation = new Simulation(seed, 'azurier');
    let engine: GameEngine | null = null;
    const renderer = await createRenderer({
      host: gameHost,
      state: simulation.state,
      onSelect: (target, additive) => engine?.pointSelect(target, additive),
      onBoxSelect: (ids, additive) => engine?.selectCitizens(ids, additive),
      onSelectAlike: (ids) => engine?.selectCitizens(ids, false),
      onContext: (info) => engine?.contextAt(info),
      onHover: (info) => engine?.bus.emit('hoverChanged', { info }),
    });
    engine = new GameEngine(simulation, renderer);
    engine.hud = createHud(hudHost, engine);
    engine.camera.focus(simulation.state.settlement.center);
    engine.lastTime = performance.now();
    engine.frame = requestAnimationFrame(engine.loop);
    return engine;
  }

  get state(): SimState { return this.simulation.state; }
  get camera(): CameraView { return this.renderer.camera; }
  get selection(): Selection | null { return this.current; }

  on<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): () => void {
    return this.bus.on(event, handler);
  }

  setSpeed(speed: GameSpeed): void {
    this.state.clock.speed = speed;
    this.bus.emit('speedChanged', { speed });
  }

  setNation(nation: NationId): void {
    this.simulation.setNation(nation);
    this.bus.emit('nationChanged', { nation });
  }

  setFogEnabled(enabled: boolean): void {
    this.state.fog.enabled = enabled;
    this.bus.emit('fogChanged', { enabled });
  }

  select(selection: Selection | null): void {
    this.current = selection;
    this.renderer.setSelection(selection);
    this.bus.emit('selectionChanged', { selection });
  }

  command(target: PointTarget): void {
    const at = targetPosition(this.state, target);
    if (!at) return;
    const chosen = selectedCitizens(this.current);
    const nearest = chosen.length > 0 ? null : nearestCitizen(this.state, at);
    const accepted = this.simulation.command(nearest === null ? chosen : [nearest], target);
    this.renderer.showCommand(at, accepted > 0);
    if (accepted === 0) this.bus.emit('notice', { text: 'Dorthin führt kein Weg.', at, tone: 'warn' });
  }

  newWorld(): void {
    const { clock, fog, settlement, map } = this.state;
    const next = new Simulation((map.seed * 31 + 17 + Math.floor(performance.now())) >>> 0, settlement.nation);
    next.state.clock.speed = clock.speed;
    next.state.fog.enabled = fog.enabled;
    this.simulation = next;
    this.accumulator = 0;
    this.select(null);
    this.renderer.setState(next.state);
    this.bus.emit('stateReplaced', { state: next.state });
    this.camera.focus(next.state.settlement.center);
    this.bus.emit('notice', { text: 'Eine neue Welt wartet auf dich.', at: next.state.settlement.center, tone: 'info' });
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.hud?.destroy();
    this.renderer.destroy();
    this.bus.clear();
  }

  private pointSelect(target: PointTarget, additive: boolean): void {
    if (additive && target.kind === 'citizen') this.selectCitizens([target.id], true);
    else if (!additive) this.select(target);
  }

  /** Umschalt ergänzt die Gruppe oder nimmt bereits Gewählte wieder heraus. */
  private selectCitizens(ids: readonly number[], additive: boolean): void {
    if (!additive) {
      this.select(groupSelection(ids));
      return;
    }
    if (ids.length === 0) return;
    const before = selectedCitizens(this.current);
    const allChosen = ids.every((id) => before.includes(id));
    this.select(groupSelection(allChosen ? before.filter((id) => !ids.includes(id)) : [...new Set([...before, ...ids])]));
  }

  private contextAt(info: PointerInfo): void {
    if (selectedCitizens(this.current).length > 0) this.command(info.target);
    else this.bus.emit('contextRequested', { info });
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const step = 1 / CONFIG.tickRate;
    this.accumulator += dt * this.state.clock.speed;
    let steps = 0;
    while (this.accumulator >= step && steps < CONFIG.maxStepsPerFrame) {
      this.simulation.step(step);
      this.accumulator -= step;
      steps += 1;
    }
    if (steps === CONFIG.maxStepsPerFrame) this.accumulator %= step;
    this.renderer.render(Math.min(1, this.accumulator / step), dt);
    this.hud?.update(dt);
    this.frame = requestAnimationFrame(this.loop);
  };
}
