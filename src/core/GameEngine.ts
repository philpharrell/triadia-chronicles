import { createRenderer } from '../engine/createRenderer';
import { Simulation } from '../sim/Simulation';
import { createHud } from '../ui/createHud';
import { BUILDINGS } from '../data/buildings';
import { CONFIG } from './Config';
import type {
  BuildingId, CameraView, CommandResult, GameController, GameEvents, GameRenderer, GameSpeed, Hud, NationId,
  PlacementCheck, PointerInfo, PointTarget, ProfessionId, Selection, SimState, TilePos, Trainee,
} from './contracts';
import { EventBus } from './EventBus';
import { allInClass, groupSelection, livingSelection, nearestCitizen, selectedCitizens, targetPosition } from './selection';

/** Verbindet Simulation, Darstellung und HUD und treibt die Hauptschleife. */
export class GameEngine implements GameController {
  private readonly bus = new EventBus<GameEvents>();
  private hud: Hud | null = null;
  private current: Selection | null = null;
  private check: PlacementCheck | null = null;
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
      onSelect: (info, additive) => engine?.pointSelect(info, additive),
      onBoxSelect: (ids, additive) => engine?.selectCitizens(ids, additive),
      onSelectAlike: (ids) => engine?.selectCitizens(ids, false),
      onContext: (info) => engine?.contextAt(info),
      onHover: (info) => engine?.hoverAt(info),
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
  get placement(): PlacementCheck | null { return this.check; }

  on<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): () => void {
    return this.bus.on(event, handler);
  }

  setSpeed(speed: GameSpeed): void {
    this.state.clock.speed = speed;
    this.bus.emit('speedChanged', { speed });
  }

  setNation(nation: NationId): void {
    this.simulation.setNation(nation);
    if (this.check) this.setPlacement(this.simulation.city.checkPlacement(this.check.type, this.check.x, this.check.y));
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
    const accepted = this.simulation.economy.command(nearest === null ? chosen : [nearest], target);
    this.renderer.showCommand(at, accepted > 0);
    if (accepted > 0) return;
    const text = allInClass(this.state, chosen) ? 'Im Unterricht nimmt niemand Befehle an.' : 'Dorthin führt kein Weg.';
    this.bus.emit('notice', { text, at, tone: 'warn' });
  }

  startPlacement(type: BuildingId): void {
    this.select(null);
    this.movePlacement(type, this.camera.center);
  }

  cancelPlacement(): void {
    if (this.check) this.setPlacement(null);
  }

  demolish(buildingId: number): CommandResult { return this.simulation.city.demolish(buildingId); }
  setPaused(buildingId: number, paused: boolean): CommandResult { return this.simulation.city.setPaused(buildingId, paused); }
  train(who: Trainee, target: ProfessionId): CommandResult { return this.simulation.economy.train(who, target); }
  cancelTraining(citizenId: number): CommandResult { return this.simulation.economy.cancelTraining(citizenId); }
  assignOperator(buildingId: number, who: Trainee | null): CommandResult {
    return this.simulation.economy.assignOperator(buildingId, who);
  }

  setAutoOperators(enabled: boolean): void {
    this.simulation.economy.setAutoOperators(enabled);
    this.bus.emit('optionsChanged', { options: this.state.options });
  }

  setConversion(percent: number): void { this.simulation.economy.setConversion(percent); }
  convertNow(): CommandResult { return this.simulation.economy.convertNow(); }

  newWorld(): void {
    this.cancelPlacement();
    const { clock, fog, settlement, map, options } = this.state;
    const next = new Simulation((map.seed * 31 + 17 + Math.floor(performance.now())) >>> 0, settlement.nation);
    next.state.clock.speed = clock.speed;
    next.state.fog.enabled = fog.enabled;
    next.economy.setAutoOperators(options.autoOperators);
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

  private setPlacement(check: PlacementCheck | null): void {
    this.check = check;
    this.renderer.setPlacement(check);
    this.bus.emit('placementChanged', { check });
  }

  /** Die Grundfläche liegt mittig unter dem Zeiger. */
  private movePlacement(type: BuildingId, at: TilePos): void {
    const offset = (BUILDINGS[type].size - 1) / 2;
    this.setPlacement(this.simulation.city.checkPlacement(type, Math.floor(at.x - offset), Math.floor(at.y - offset)));
  }

  private hoverAt(info: PointerInfo | null): void {
    if (this.check && info) this.movePlacement(this.check.type, info.at);
    this.bus.emit('hoverChanged', { info });
  }

  /** Klick setzt das Gebäude, mit Umschalt bleibt der Baumodus an. Beim Tippen zeigt der erste Tipp nur die Vorschau. */
  private placeAt(before: PlacementCheck, info: PointerInfo, keepBuilding: boolean): void {
    this.movePlacement(before.type, info.at);
    const check = this.check;
    if (!check || (info.touch && (check.x !== before.x || check.y !== before.y))) return;
    // Die Ablehnung zeigt das HUD anhand der roten Vorschau.
    if (check.problems.length > 0) return;
    const result = this.simulation.city.place(check.type, check.x, check.y);
    if (result.ok && !keepBuilding) this.setPlacement(null);
    else this.movePlacement(check.type, info.at);
  }

  private pointSelect(info: PointerInfo, additive: boolean): void {
    const { target } = info;
    if (this.check) this.placeAt(this.check, info, additive);
    else if (additive && target.kind === 'citizen') this.selectCitizens([target.id], true);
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
    if (this.check) this.setPlacement(null);
    else if (selectedCitizens(this.current).length > 0) this.command(info.target);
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
    for (const event of this.simulation.takeEvents()) this.bus.emit('simEvent', { event });
    const alive = livingSelection(this.state, this.current);
    if (alive !== this.current) this.select(alive);
    this.renderer.render(Math.min(1, this.accumulator / step), dt);
    this.hud?.update(dt);
    this.frame = requestAnimationFrame(this.loop);
  };
}
