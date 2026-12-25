import { CONFIG } from '../core/Config';
import type {
  FogSource, NationId, PointTarget, SimContext, SimState, SimSystem, WalkerSystem,
} from '../core/contracts';
import { createRng } from '../core/random';
import { createWalkers } from '../citizens/WalkerSystem';
import { createPreviewSettlement } from '../city/PreviewSettlement';
import { BUILDINGS } from '../data/buildings';
import { createWildlife } from '../economy/WildlifeSystem';
import { createFog } from '../world/FogOfWar';
import { generateMap } from '../world/generateMap';
import { createPathWear } from '../world/PathWearSystem';

const CITIZEN_SIGHT = 4;
const FOG_INTERVAL_TICKS = 3;

/** Kopflose Simulation: kein DOM, kein Rendering, deterministisch über den Seed. */
export class Simulation {
  readonly state: SimState;
  private readonly systems: SimSystem[];
  private readonly walkers: WalkerSystem;

  constructor(seed: number, nation: NationId) {
    const rng = createRng(seed ^ 0x5f3759df);
    let id = 1;
    const nextId = (): number => id++;
    const map = generateMap({ ...CONFIG.map, seed });
    const settlement = createPreviewSettlement(map, nation, rng, nextId);
    this.state = {
      map,
      wear: createPathWear(map),
      fog: createFog(map),
      settlement,
      animals: [],
      citizens: [],
      clock: { tick: 0, seconds: 0, speed: 1 },
    };
    const context: SimContext = { state: this.state, rng, nextId };
    this.walkers = createWalkers(context);
    this.systems = [createWildlife(context), this.walkers];
    this.updateFog();
  }

  step(dt: number): void {
    const { clock, wear } = this.state;
    for (const system of this.systems) system.tick(dt);
    wear.tick(dt);
    clock.tick += 1;
    clock.seconds += dt;
    if (clock.tick % FOG_INTERVAL_TICKS === 0) this.updateFog();
  }

  /** Liefert die Zahl der Bürger, die losgehen. */
  command(citizenIds: readonly number[], target: PointTarget): number {
    return this.walkers.command(citizenIds, target);
  }

  setNation(nation: NationId): void {
    const { settlement, citizens } = this.state;
    settlement.nation = nation;
    for (const building of settlement.buildings) building.nation = nation;
    for (const citizen of citizens) citizen.nation = nation;
  }

  private updateFog(): void {
    const { settlement, citizens, fog } = this.state;
    const sources: FogSource[] = settlement.buildings.map((b) => ({
      x: b.x + b.size / 2,
      y: b.y + b.size / 2,
      radius: BUILDINGS[b.type].sight,
    }));
    for (const c of citizens) sources.push({ x: c.x, y: c.y, radius: CITIZEN_SIGHT });
    fog.update(sources);
  }
}
