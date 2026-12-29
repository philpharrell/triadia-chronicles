/** Baumodus: Vorschau unter dem Zeiger, gewählte Eingangsseite und das Setzen per Klick. */
import { BUILDINGS } from '../data/buildings';
import type { Simulation } from '../sim/Simulation';
import { clearableUnder } from './clearing';
import type { BuildingId, Facing, PlacementCheck, PointerInfo, TilePos } from './contracts';

type Plan = Pick<PlacementCheck, 'type' | 'founderId'>;

export class PlacementMode {
  private current: PlacementCheck | null = null;
  /** Vom Spieler gewählte Eingangsseite, null = die Prüfung wählt die Seite zum Rathaus. */
  private facing: Facing | null = null;

  constructor(
    private readonly simulation: () => Simulation,
    private readonly realmId: () => number,
    private readonly changed: (check: PlacementCheck | null) => void,
  ) {}

  get check(): PlacementCheck | null { return this.current; }

  start(type: BuildingId, founderId: number | null, at: TilePos): void {
    this.move({ type, founderId }, at);
  }

  cancel(): void {
    if (this.current) this.set(null);
  }

  hover(at: TilePos): void {
    if (this.current) this.move(this.current, at);
  }

  turn(): void {
    if (!this.current) return;
    this.facing = this.current.facing === 'left' ? 'right' : 'left';
    this.recheck(this.current, this.current.x, this.current.y);
  }

  /** Klick setzt das Gebäude, mit Umschalt bleibt der Baumodus an. Beim Tippen zeigt der erste Tipp nur die Vorschau. */
  placeAt(info: PointerInfo, keepBuilding: boolean): void {
    const before = this.current;
    if (!before) return;
    this.move(before, info.at);
    const check = this.current;
    if (!check || (info.touch && (check.x !== before.x || check.y !== before.y))) return;
    const { city, economy, state } = this.simulation();
    // Stehen nur Bäume oder Felsen im Weg, räumt der Klick sie weg. Jede andere Ablehnung zeigt das HUD anhand der roten Vorschau.
    const nodes = clearableUnder(state, check);
    if (nodes.length > 0) economy.setClearing(this.realmId(), nodes.map(({ id }) => id), true);
    if (check.problems.length > 0) return;
    const { type, x, y, founderId, facing } = check;
    const result = founderId === null
      ? city.place(this.realmId(), type, x, y, facing)
      : economy.sendFounder(founderId, x, y, facing);
    if (result.ok && (!keepBuilding || founderId !== null)) this.set(null);
    else this.move(check, info.at);
  }

  /** Die Grundfläche liegt mittig unter dem Zeiger. */
  private move(plan: Plan, at: TilePos): void {
    const offset = (BUILDINGS[plan.type].size - 1) / 2;
    this.recheck(plan, Math.floor(at.x - offset), Math.floor(at.y - offset));
  }

  private recheck({ type, founderId }: Plan, x: number, y: number): void {
    this.set(this.simulation().city.checkPlacement(type, x, y, {
      ...(founderId === null ? {} : { founderId }),
      ...(this.facing === null ? {} : { facing: this.facing }),
    }));
  }

  private set(check: PlacementCheck | null): void {
    this.current = check;
    this.changed(check);
  }
}
