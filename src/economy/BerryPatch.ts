/** Beerensträucher rund um eine Stadt. Sie reifen zusammen in festem Tempo, egal wie viele es sind. */
import type { ResourceNode, SettlementState, SimContext, SimSystem, TilePos } from '../core/contracts';
import { realmOf, techFactor } from '../core/realm';
import { torusDistance } from '../core/torus';

/** So oft trägt einer der Sträucher neue Beeren, damit jede Karte gleich viel hergibt. */
export const BERRY_SECONDS = 20;
/** Beeren je Mal, genau eine Traglast. */
export const BERRY_BATCH = 2;
/** So viele Beeren hängen höchstens zugleich an den Sträuchern einer Stadt. */
export const RIPE_LIMIT = 30;
/** So weit vom Rathaus pflücken Träger, mindestens aber an den nächsten Sträuchern. */
export const FORAGE_RADIUS = 30;
export const FORAGE_MIN_BUSHES = 8;
/** So viele Sträucher tragen schon, wenn eine Stadt beginnt. */
export const RIPE_BUSHES_AT_START = 2;

/** Unter so vielen zufälligen Sträuchern trägt der nächste, deshalb liegen die meisten Beeren nah am Dorf. */
const BUSH_CHOICES = 3;

/** Jeder Strauch gehört höchstens einer Stadt. Eine neue übernimmt die, die ihr näher sind. */
export function createBerryPatch(
  context: SimContext, settlement: SettlementState, neighbors: readonly BerryPatch[], isReachable: (pos: TilePos) => boolean,
): BerryPatch {
  const { map } = context.state;
  const candidates = [...map.nodes.values()]
    .filter((node) => node.kind === 'berries' && isReachable(node))
    .map((node) => ({ node, distance: torusDistance(map, node, settlement.center) }))
    .sort((a, b) => a.distance - b.distance);
  const bushes: ResourceNode[] = [];
  for (const { node, distance } of candidates) {
    if (distance > FORAGE_RADIUS && bushes.length >= FORAGE_MIN_BUSHES) break;
    const owner = neighbors.find((patch) => patch.bushes.includes(node));
    if (!owner || owner.cede(node, distance)) bushes.push(node);
  }
  for (const bush of bushes.slice(0, RIPE_BUSHES_AT_START)) bush.amount = Math.max(bush.amount, BERRY_BATCH);
  map.nodesRevision += 1;
  return new BerryPatch(context, settlement, bushes);
}

export class BerryPatch implements SimSystem {
  private sinceBerries = 0;

  /** `own`: der nächste zuerst. Weiter entfernte rührt niemand an. */
  constructor(
    private readonly context: SimContext,
    private readonly settlement: SettlementState,
    private readonly own: ResourceNode[],
  ) {}

  get bushes(): readonly ResourceNode[] { return this.own; }

  /** Gibt einen Strauch an eine nähere Stadt ab, behält aber genug für sich. */
  cede(bush: ResourceNode, distance: number): boolean {
    const isCloser = distance < torusDistance(this.context.state.map, bush, this.settlement.center);
    if (!isCloser || this.own.length <= FORAGE_MIN_BUSHES) return false;
    this.own.splice(this.own.indexOf(bush), 1);
    return true;
  }

  tick(dt: number): void {
    this.sinceBerries += dt * techFactor(realmOf(this.context.state, this.settlement), 'berries');
    if (this.sinceBerries < BERRY_SECONDS) return;
    this.sinceBerries -= BERRY_SECONDS;
    this.ripen();
  }

  private ripen(): void {
    const { state: { map }, rng } = this.context;
    if (this.own.reduce((sum, { amount }) => sum + amount, 0) >= RIPE_LIMIT) return;
    // Überbaute Sträucher gibt es nicht mehr.
    const open = this.own.filter((bush) => (
      map.nodes.get(bush.id) === bush && bush.amount + BERRY_BATCH <= bush.maxAmount
    ));
    let index = open.length;
    for (let i = 0; i < BUSH_CHOICES; i += 1) index = Math.min(index, Math.floor(rng() * open.length));
    const bush = open[index];
    if (!bush) return;
    if (bush.amount < 1) map.nodesRevision += 1;
    bush.amount += BERRY_BATCH;
  }
}
