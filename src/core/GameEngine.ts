import { createRenderer } from '../engine/createRenderer';
import { Simulation } from '../sim/Simulation';
import { createHud } from '../ui/createHud';
import { BUILDINGS } from '../data/buildings';
import { CONFIG } from './Config';
import type {
  BuildingId, CameraView, CommandResult, GameController, GameEvents, GameRenderer, GameSpeed, Hud, NationId,
  PlacementCheck, PointerInfo, PointTarget, ProfessionId, RealmState, Selection, SettlementState, SimEvent, SimState,
  TechId, TilePos, Trainee,
} from './contracts';
import { EventBus } from './EventBus';
import { citiesOf, cityById, playerRealm } from './realm';
import { allInClass, cityOfSelection, groupSelection, livingSelection, nearestCitizen, selectedCitizens, targetPosition } from './selection';

/** Verbindet Simulation, Darstellung und HUD und treibt die Hauptschleife. */
export class GameEngine implements GameController {
  private readonly bus = new EventBus<GameEvents>();
  private hud: Hud | null = null;
  private current: Selection | null = null;
  private check: PlacementCheck | null = null;
  /** Id der Stadt im HUD, null = Hauptstadt. */
  private shownCity: number | null = null;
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
    renderer.setActiveCity(engine.city.id);
    engine.camera.focus(engine.city.center);
    engine.lastTime = performance.now();
    engine.frame = requestAnimationFrame(engine.loop);
    return engine;
  }

  get state(): SimState { return this.simulation.state; }
  get camera(): CameraView { return this.renderer.camera; }
  get selection(): Selection | null { return this.current; }
  get placement(): PlacementCheck | null { return this.check; }

  get realm(): RealmState { return playerRealm(this.state); }

  get city(): SettlementState {
    const shown = cityById(this.state, this.shownCity) ?? citiesOf(this.state, this.realm.id)[0];
    if (!shown) throw new Error('Das Reich hat keine Stadt mehr.');
    return shown;
  }

  setCity(cityId: number): void {
    this.showCity(cityId);
    this.camera.focus(this.city.center);
  }

  renameCity(cityId: number, name: string): CommandResult {
    const result = this.simulation.city.rename(cityId, name);
    if (result.ok) this.bus.emit('cityChanged', { city: this.city });
    return result;
  }

  on<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): () => void {
    return this.bus.on(event, handler);
  }

  setSpeed(speed: GameSpeed): void {
    this.state.clock.speed = speed;
    this.bus.emit('speedChanged', { speed });
  }

  setNation(nation: NationId): void {
    this.simulation.setNation(nation);
    if (this.check) this.recheck(this.check, this.check.x, this.check.y);
    this.bus.emit('nationChanged', { nation });
  }

  setFogEnabled(enabled: boolean): void {
    this.state.fog.enabled = enabled;
    this.bus.emit('fogChanged', { enabled });
  }

  select(selection: Selection | null): void {
    this.current = selection;
    this.renderer.setSelection(selection);
    this.showCity(cityOfSelection(this.state, selection));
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

  hasRoom(type: BuildingId): boolean { return this.simulation.city.hasRoom(this.city.id, type); }

  startPlacement(type: BuildingId): void {
    this.select(null);
    this.movePlacement({ type, founderId: null }, this.camera.center);
  }

  startFounding(founderId: number): void {
    this.movePlacement({ type: 'townHall', founderId }, this.camera.center);
  }

  cancelPlacement(): void {
    if (this.check) this.setPlacement(null);
  }

  demolish(buildingId: number): CommandResult { return this.simulation.city.demolish(buildingId); }
  setPaused(buildingId: number, paused: boolean): CommandResult { return this.simulation.city.setPaused(buildingId, paused); }
  restore(buildingId: number): CommandResult { return this.simulation.city.restore(buildingId); }
  restoreAll(cityId: number): CommandResult { return this.simulation.city.restoreAll(cityId); }
  train(cityId: number, who: Trainee, target: ProfessionId): CommandResult {
    return this.simulation.economy.train(cityId, who, target);
  }

  cancelTraining(citizenId: number): CommandResult { return this.simulation.economy.cancelTraining(citizenId); }
  assignOperator(buildingId: number, who: Trainee | null): CommandResult {
    return this.simulation.economy.assignOperator(buildingId, who);
  }

  setAutoOperators(enabled: boolean): void {
    this.simulation.economy.setAutoOperators(enabled);
    this.bus.emit('optionsChanged', { options: this.state.options });
  }

  setConversion(cityId: number, percent: number): void { this.simulation.economy.setConversion(cityId, percent); }
  convertNow(cityId: number): CommandResult { return this.simulation.economy.convertNow(cityId); }

  research(tech: TechId, first = false): CommandResult {
    return this.afterResearch(this.simulation.tech.research(this.realm.id, tech, first));
  }

  cancelResearch(tech: TechId): CommandResult {
    return this.afterResearch(this.simulation.tech.cancelResearch(this.realm.id, tech));
  }

  setResearchBudget(gold: number): void {
    this.simulation.tech.setResearchBudget(this.realm.id, gold);
    this.bus.emit('researchChanged', { realm: this.realm });
  }

  newWorld(): void {
    this.cancelPlacement();
    const { clock, fog, map, options } = this.state;
    const next = new Simulation((map.seed * 31 + 17 + Math.floor(performance.now())) >>> 0, this.realm.nation);
    next.state.clock.speed = clock.speed;
    next.state.fog.enabled = fog.enabled;
    next.economy.setAutoOperators(options.autoOperators);
    this.simulation = next;
    this.accumulator = 0;
    this.shownCity = null;
    this.select(null);
    this.renderer.setState(next.state);
    this.renderer.setActiveCity(this.city.id);
    this.bus.emit('stateReplaced', { state: next.state });
    this.camera.focus(this.city.center);
    this.bus.emit('notice', { text: 'Eine neue Welt wartet auf dich.', at: this.city.center, tone: 'info' });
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
  private movePlacement(plan: Pick<PlacementCheck, 'type' | 'founderId'>, at: TilePos): void {
    const offset = (BUILDINGS[plan.type].size - 1) / 2;
    this.recheck(plan, Math.floor(at.x - offset), Math.floor(at.y - offset));
  }

  private recheck({ type, founderId }: Pick<PlacementCheck, 'type' | 'founderId'>, x: number, y: number): void {
    this.setPlacement(this.simulation.city.checkPlacement(type, x, y, founderId ?? undefined));
  }

  /** Null ändert nichts, fremde Städte zeigt das HUD nicht. */
  private showCity(cityId: number | null): void {
    const next = cityById(this.state, cityId);
    if (!next || next.realmId !== this.realm.id || next === this.city) return;
    this.shownCity = next.id;
    this.renderer.setActiveCity(next.id);
    this.bus.emit('cityChanged', { city: next });
  }

  private afterResearch(result: CommandResult): CommandResult {
    if (result.ok) this.bus.emit('researchChanged', { realm: this.realm });
    return result;
  }

  private announce(event: SimEvent): void {
    this.bus.emit('simEvent', { event });
    if (event.kind === 'researchFinished') this.bus.emit('researchChanged', { realm: this.realm });
    if (event.kind === 'cityFounded') this.bus.emit('citiesChanged', { cities: citiesOf(this.state, this.realm.id) });
  }

  private hoverAt(info: PointerInfo | null): void {
    if (this.check && info) this.movePlacement(this.check, info.at);
    this.bus.emit('hoverChanged', { info });
  }

  /** Klick setzt das Gebäude, mit Umschalt bleibt der Baumodus an. Beim Tippen zeigt der erste Tipp nur die Vorschau. */
  private placeAt(before: PlacementCheck, info: PointerInfo, keepBuilding: boolean): void {
    this.movePlacement(before, info.at);
    const check = this.check;
    if (!check || (info.touch && (check.x !== before.x || check.y !== before.y))) return;
    // Die Ablehnung zeigt das HUD anhand der roten Vorschau.
    if (check.problems.length > 0) return;
    const { type, x, y, founderId } = check;
    const { city, economy } = this.simulation;
    const result = founderId === null ? city.place(type, x, y) : economy.sendFounder(founderId, x, y);
    if (result.ok && (!keepBuilding || founderId !== null)) this.setPlacement(null);
    else this.movePlacement(check, info.at);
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
    for (const event of this.simulation.takeEvents()) this.announce(event);
    const alive = livingSelection(this.state, this.current);
    if (alive !== this.current) this.select(alive);
    this.renderer.render(Math.min(1, this.accumulator / step), dt);
    this.hud?.update(dt);
    this.frame = requestAnimationFrame(this.loop);
  };
}
