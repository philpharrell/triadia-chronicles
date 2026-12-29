import { createRenderer } from '../engine/createRenderer';
import { Simulation } from '../sim/Simulation';
import { createHud } from '../ui/createHud';
import { CONFIG } from './Config';
import { NATION_IDS } from './contracts';
import type {
  BuildingId, CameraView, CommandResult, CrowdKind, DiplomaticStance, GameController, GameEvents, GameRenderer, GameSpeed, GoodId,
  Hud, NationId, PlacementCheck, PointerInfo, PointTarget, ProfessionId, RealmState, Selection, SettlementState, SimEvent,
  SimState, TechId, TradeRule, Trainee,
} from './contracts';
import { EventBus } from './EventBus';
import { canCommand, giveOrder, onOwnBuilding } from './orders';
import { PlacementMode } from './PlacementMode';
import { citiesOf, cityById, outcomeOf, playerRealm } from './realm';
import {
  cityOfSelection, groupSelection, isOwnCitizen, isOwnUnit, livingSelection, selectedCrowd, selectedUnits, targetPosition,
} from './selection';

/** Jedes andere Volk hat ein Dorf in der Nachbarschaft. */
const createWorld = (seed: number, nation: NationId): Simulation => (
  new Simulation(seed, nation, { neighbors: NATION_IDS.filter((id) => id !== nation), size: CONFIG.sharedMap })
);

/** Danach stehen Völker anders zueinander. */
const DIPLOMATIC: ReadonlySet<SimEvent['kind']> = new Set(['stanceChanged', 'offerReceived', 'offerDeclined', 'realmDefeated']);

/** Verbindet Simulation, Darstellung und HUD und treibt die Hauptschleife. */
export class GameEngine implements GameController {
  private readonly bus = new EventBus<GameEvents>();
  private hud: Hud | null = null;
  private current: Selection | null = null;
  /** Stadt im HUD. Nach dem Verlust der letzten bleibt sie als Erinnerung stehen. */
  private shown: SettlementState;
  private patrolling = false;
  private isOver = false;
  private accumulator = 0;
  private lastTime = 0;
  private frame = 0;
  private readonly building = new PlacementMode(() => this.simulation, () => this.realm.id, (check) => {
    this.renderer.setPlacement(check);
    this.bus.emit('placementChanged', { check });
  });

  private constructor(private simulation: Simulation, private readonly renderer: GameRenderer) {
    this.shown = this.capital();
  }

  static async start(gameHost: HTMLElement, hudHost: HTMLElement, seed: number): Promise<GameEngine> {
    const simulation = createWorld(seed, 'azurier');
    let engine: GameEngine | null = null;
    const renderer = await createRenderer({
      host: gameHost,
      state: simulation.state,
      onSelect: (info, additive) => engine?.pointSelect(info, additive),
      onBoxSelect: (kind, ids, additive) => engine?.selectCrowd(kind, ids, additive),
      onSelectAlike: (kind, ids) => engine?.selectCrowd(kind, ids, false),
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
  get placement(): PlacementCheck | null { return this.building.check; }
  get realm(): RealmState { return playerRealm(this.state); }
  get city(): SettlementState { return this.shown; }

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

  setFogEnabled(enabled: boolean): void {
    this.state.fog.enabled = enabled;
    this.bus.emit('fogChanged', { enabled });
  }

  select(selection: Selection | null): void {
    this.cancelPatrol();
    this.current = selection;
    this.renderer.setSelection(selection);
    this.showCity(cityOfSelection(this.state, selection));
    this.bus.emit('selectionChanged', { selection });
  }

  command(target: PointTarget): void { this.order(target, false); }

  setClearing(nodeIds: readonly number[], wanted: boolean): CommandResult {
    return this.simulation.economy.setClearing(this.realm.id, nodeIds, wanted);
  }

  hasRoom(type: BuildingId): boolean { return this.simulation.city.hasRoom(this.city.id, type); }

  startPlacement(type: BuildingId): void {
    this.select(null);
    this.building.start(type, null, this.camera.center);
  }

  startFounding(founderId: number): void { this.building.start('townHall', founderId, this.camera.center); }
  turnPlacement(): void { this.building.turn(); }
  cancelPlacement(): void { this.building.cancel(); }

  demolish(buildingId: number): CommandResult { return this.own(buildingId, ({ city }) => city.demolish(buildingId)); }
  setPaused(buildingId: number, paused: boolean): CommandResult {
    return this.own(buildingId, ({ city }) => city.setPaused(buildingId, paused));
  }

  restore(buildingId: number): CommandResult { return this.own(buildingId, ({ city }) => city.restore(buildingId)); }
  restoreAll(cityId: number): CommandResult { return this.simulation.city.restoreAll(cityId); }
  train(cityId: number, who: Trainee, target: ProfessionId): CommandResult {
    return this.simulation.economy.train(cityId, who, target);
  }

  cancelTraining(citizenId: number): CommandResult { return this.simulation.economy.cancelTraining(citizenId); }
  assignOperator(buildingId: number, who: Trainee | null): CommandResult {
    return this.own(buildingId, ({ economy }) => economy.assignOperator(buildingId, who));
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

  setTradeRule(cityId: number, good: GoodId, change: Partial<TradeRule>): CommandResult {
    return this.simulation.economy.setTradeRule(cityId, good, change);
  }

  recruit(buildingId: number, unitId: string): CommandResult {
    return this.own(buildingId, ({ military }) => military.recruit(buildingId, unitId));
  }

  cancelRecruit(buildingId: number, orderId: number): CommandResult {
    return this.own(buildingId, ({ military }) => military.cancelRecruit(buildingId, orderId));
  }

  vacate(buildingId: number): CommandResult { return this.own(buildingId, ({ military }) => military.vacate(buildingId)); }

  stopUnits(): void {
    this.cancelPatrol();
    this.simulation.military.stop(selectedUnits(this.current).filter((id) => isOwnUnit(this.state, id)));
  }

  startPatrol(): void {
    if (selectedUnits(this.current).some((id) => isOwnUnit(this.state, id))) this.setPatrolling(true);
  }

  cancelPatrol(): void { this.setPatrolling(false); }

  propose(realmId: number, stance: DiplomaticStance): CommandResult {
    return this.afterDiplomacy(this.simulation.diplomacy.propose(this.realm.id, realmId, stance));
  }

  answerOffer(offerId: number, accept: boolean): CommandResult {
    if (!this.state.offers.some(({ id, to }) => id === offerId && to === this.realm.id)) return { ok: false, reason: 'notFound' };
    return this.afterDiplomacy(this.simulation.diplomacy.answer(offerId, accept));
  }

  startAs(nation: NationId): void {
    this.replaceWorld(createWorld(this.state.map.seed, nation), 'Ein neues Spiel beginnt.');
  }

  newWorld(): void {
    const seed = (this.state.map.seed * 31 + 17 + Math.floor(performance.now())) >>> 0;
    this.replaceWorld(createWorld(seed, this.realm.nation), 'Eine neue Welt wartet auf dich.');
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.hud?.destroy();
    this.renderer.destroy();
    this.bus.clear();
  }

  private own(buildingId: number, act: (simulation: Simulation) => CommandResult): CommandResult {
    return onOwnBuilding(this.state, buildingId, () => act(this.simulation));
  }

  private replaceWorld(next: Simulation, text: string): void {
    this.cancelPlacement();
    const { clock, fog, options } = this.state;
    // Ein beendetes Spiel steht still, das neue soll laufen.
    next.state.clock.speed = this.isOver ? 1 : clock.speed;
    next.state.fog.enabled = fog.enabled;
    next.economy.setAutoOperators(options.autoOperators);
    this.simulation = next;
    this.accumulator = 0;
    this.isOver = false;
    this.shown = this.capital();
    this.select(null);
    this.renderer.setState(next.state);
    this.renderer.setActiveCity(this.city.id);
    this.bus.emit('stateReplaced', { state: next.state });
    this.camera.focus(this.city.center);
    this.bus.emit('notice', { text, at: this.city.center, tone: 'info' });
  }

  private capital(): SettlementState {
    const [first] = citiesOf(this.state, this.realm.id);
    if (!first) throw new Error('Ein neues Spiel braucht eine Stadt.');
    return first;
  }

  /** Null ändert nichts, fremde Städte zeigt das HUD nicht. */
  private showCity(cityId: number | null): void {
    const next = cityById(this.state, cityId);
    if (!next || next.realmId !== this.realm.id || next === this.shown) return;
    this.shown = next;
    this.renderer.setActiveCity(next.id);
    this.bus.emit('cityChanged', { city: next });
  }

  private setPatrolling(active: boolean): void {
    if (this.patrolling === active) return;
    this.patrolling = active;
    this.bus.emit('patrolChanged', { active });
  }

  private order(target: PointTarget, patrol: boolean): void {
    const at = targetPosition(this.state, target);
    this.cancelPatrol();
    if (!at) return;
    const refusal = giveOrder(this.simulation, this.current, target, patrol);
    this.renderer.showCommand(at, refusal === null);
    if (refusal !== null) this.bus.emit('notice', { text: refusal, at, tone: 'warn' });
  }

  private afterResearch(result: CommandResult): CommandResult {
    if (result.ok) this.bus.emit('researchChanged', { realm: this.realm });
    return result;
  }

  private afterDiplomacy(result: CommandResult): CommandResult {
    if (result.ok) this.bus.emit('diplomacyChanged', { state: this.state });
    return result;
  }

  private announce(event: SimEvent): void {
    if (event.kind === 'cityLost' && event.own && !cityById(this.state, this.shown.id)) {
      this.showCity(citiesOf(this.state, this.realm.id)[0]?.id ?? null);
    }
    this.bus.emit('simEvent', { event });
    if (event.kind === 'researchFinished') this.bus.emit('researchChanged', { realm: this.realm });
    if (event.kind === 'cityFounded' || event.kind === 'cityLost') {
      this.bus.emit('citiesChanged', { cities: citiesOf(this.state, this.realm.id) });
    }
    if (DIPLOMATIC.has(event.kind)) this.bus.emit('diplomacyChanged', { state: this.state });
  }

  private checkEnd(): void {
    if (this.isOver) return;
    const outcome = outcomeOf(this.state);
    if (!outcome) return;
    this.isOver = true;
    this.cancelPlacement();
    this.select(null);
    this.setSpeed(0);
    this.bus.emit('gameOver', { won: outcome === 'won' });
  }

  private hoverAt(info: PointerInfo | null): void {
    if (info) this.building.hover(info.at);
    this.bus.emit('hoverChanged', { info });
  }

  private pointSelect(info: PointerInfo, additive: boolean): void {
    const { target } = info;
    if (this.placement) this.building.placeAt(info, additive);
    else if (this.patrolling) this.order(target, true);
    else if (additive && target.kind === 'citizen' && isOwnCitizen(this.state, target.id)) this.selectCrowd('citizen', [target.id], true);
    else if (additive && target.kind === 'unit' && isOwnUnit(this.state, target.id)) this.selectCrowd('unit', [target.id], true);
    else if (!additive) this.select(target);
  }

  /** Umschalt ergänzt die Gruppe oder nimmt bereits Gewählte wieder heraus. Bürger und Einheiten mischen sich nicht. */
  private selectCrowd(kind: CrowdKind, ids: readonly number[], additive: boolean): void {
    if (!additive) return this.select(groupSelection(kind, ids));
    if (ids.length === 0) return;
    const before = selectedCrowd(this.current, kind).filter((id) => (kind === 'unit' ? isOwnUnit : isOwnCitizen)(this.state, id));
    const allChosen = ids.every((id) => before.includes(id));
    this.select(groupSelection(kind, allChosen ? before.filter((id) => !ids.includes(id)) : [...new Set([...before, ...ids])]));
  }

  private contextAt(info: PointerInfo): void {
    if (this.placement) this.cancelPlacement();
    else if (this.patrolling) this.cancelPatrol();
    else if (canCommand(this.state, this.current)) this.command(info.target);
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
    this.checkEnd();
    const alive = livingSelection(this.state, this.current);
    if (alive !== this.current) this.select(alive);
    this.renderer.render(Math.min(1, this.accumulator / step), dt);
    this.hud?.update(dt);
    this.frame = requestAnimationFrame(this.loop);
  };
}
