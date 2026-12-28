/** Reservierungen: Jede gehört einem Bürger und fällt mit dem Ende seiner Aufgabe weg. */
export const ClaimKind = {
  /** Standplatz auf einer Kachel. */
  Tile: 0,
  /** Einheiten eines Rohstoffs, die jemand abbauen will. */
  Node: 1,
  Rubble: 2,
  Bed: 3,
  Animal: 4,
  /** Material auf dem Weg zu einer Baustelle. */
  SiteWood: 5,
  SiteStone: 6,
  /** Ware im Lager, die gleich abgeholt wird. */
  StockOut: 7,
  /** Lagerplatz für Ware, die gleich kommt. */
  StockIn: 8,
  /** Gebiet, das ein Späher gerade erkundet. */
  ScoutCell: 9,
  /** Krimineller, den ein Polizist verfolgt. */
  Criminal: 10,
} as const;
export type ClaimKindCode = (typeof ClaimKind)[keyof typeof ClaimKind];

export interface Claim { readonly key: number; readonly owner: number; amount: number }

const KIND_STRIDE = 2 ** 32;

export class Claims {
  private readonly totals = new Map<number, number>();
  private readonly holders = new Map<number, number>();
  private readonly byOwner = new Map<number, Claim[]>();

  /** Summe aller Reservierungen. */
  total(kind: ClaimKindCode, id: number): number {
    return this.totals.get(kind * KIND_STRIDE + id) ?? 0;
  }

  /** Bürger, der zuletzt reserviert hat, oder null. */
  holder(kind: ClaimKindCode, id: number): number | null {
    return this.holders.get(kind * KIND_STRIDE + id) ?? null;
  }

  isFree(kind: ClaimKindCode, id: number, owner: number): boolean {
    const holder = this.holder(kind, id);
    return holder === null || holder === owner;
  }

  add(owner: number, kind: ClaimKindCode, id: number, amount = 1): Claim {
    const claim: Claim = { key: kind * KIND_STRIDE + id, owner, amount };
    this.totals.set(claim.key, (this.totals.get(claim.key) ?? 0) + amount);
    this.holders.set(claim.key, owner);
    const own = this.byOwner.get(owner);
    if (own) own.push(claim);
    else this.byOwner.set(owner, [claim]);
    return claim;
  }

  release(claim: Claim): void {
    const own = this.byOwner.get(claim.owner);
    const index = own?.indexOf(claim) ?? -1;
    if (!own || index === -1) return;
    own.splice(index, 1);
    if (own.length === 0) this.byOwner.delete(claim.owner);
    this.subtract(claim);
  }

  releaseAll(owner: number): void {
    const own = this.byOwner.get(owner);
    if (!own) return;
    this.byOwner.delete(owner);
    for (const claim of own) this.subtract(claim);
  }

  /** Legt die Reservierungen eines Bürgers beiseite. Sie gelten weiter, bis `restore` oder `drop` folgt. */
  setAside(owner: number): readonly Claim[] {
    const own = this.byOwner.get(owner) ?? [];
    this.byOwner.delete(owner);
    return own;
  }

  restore(claims: readonly Claim[]): void {
    for (const claim of claims) {
      const own = this.byOwner.get(claim.owner);
      if (own) own.push(claim);
      else this.byOwner.set(claim.owner, [claim]);
    }
  }

  drop(claims: readonly Claim[]): void {
    for (const claim of claims) this.subtract(claim);
  }

  /** Bürger mit mindestens einer Reservierung, für Prüfungen. */
  owners(): number[] { return [...this.byOwner.keys()]; }

  private subtract(claim: Claim): void {
    const rest = (this.totals.get(claim.key) ?? 0) - claim.amount;
    if (rest > 0) {
      this.totals.set(claim.key, rest);
      return;
    }
    this.totals.delete(claim.key);
    this.holders.delete(claim.key);
  }
}
