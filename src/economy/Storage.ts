/** Lager einer Stadt mit Platz- und Warenreservierungen und dem Nahrungs-Konverter. */
import type { CommandResult, GoodId, SettlementState, StorageState, TilePos } from '../core/contracts';
import type { Claims } from '../citizens/claims';
import { ClaimKind } from '../citizens/claims';
import { FOOD_PER_SPECIAL } from '../data/rules';
import type { Announcer } from './Announcer';
import type { StockKey } from './market';
import { addStock, stockOf } from './market';

const KEY_INDEX: Record<StockKey, number> = {
  wood: 0, stone: 1, food: 2, iron: 3, weapons: 4, special: 5, luxury: 6, azurier: 7, sylvaris: 8, khitari: 9,
};

/** Platz für Warennummern in einer Reservierungs-Id. */
const KEY_STRIDE = 16;

export class Storage {
  /** Angesammelter Anteil des Konverters, ab 1 wird die nächste Einheit zu Nahrung. */
  private conversionShare = 0;

  constructor(
    private readonly settlement: SettlementState,
    private readonly claims: Claims,
    private readonly announcer: Announcer,
  ) {}

  /** Reservierungs-Id der Ware in diesem Lager. */
  claimId(key: StockKey): number { return this.settlement.id * KEY_STRIDE + KEY_INDEX[key]; }

  /** Platz, der weder belegt noch für ankommende Ware reserviert ist. */
  free(good: GoodId): number {
    const { specialToFoodPercent } = this.state;
    const own = this.space(good) - this.claims.total(ClaimKind.StockIn, this.claimId(good));
    // Ist das Lager für den Spezialrohstoff voll, wird er ganz zu Nahrung.
    const converted = good === 'special' && specialToFoodPercent > 0
      ? Math.floor(this.foodSpaceForConversion() / FOOD_PER_SPECIAL) : 0;
    return Math.max(0, Math.floor(own + converted));
  }

  /** Vorrat, den noch niemand abholen will. */
  available(good: GoodId): number {
    return Math.max(0, Math.floor(this.state.stock[good]) - this.claims.total(ClaimKind.StockOut, this.claimId(good)));
  }

  get capacity(): number { return this.state.capacityPerGood; }

  /** Bestand samt der Ware, die schon unterwegs ist. */
  expected(key: StockKey): number {
    return stockOf(this.state, key) + this.claims.total(ClaimKind.StockIn, this.claimId(key));
  }

  withdraw(good: GoodId, amount: number): number {
    const taken = Math.max(0, Math.min(amount, Math.floor(this.state.stock[good])));
    this.state.stock[good] -= taken;
    return taken;
  }

  /** Nimmt so viel an, wie Platz ist, und liefert die angenommene Menge. */
  deposit(good: GoodId, amount: number, at: TilePos): number {
    let accepted = 0;
    if (good === 'special') {
      while (accepted < amount && this.acceptSpecial()) accepted += 1;
    } else {
      accepted = Math.min(amount, Math.floor(this.space(good)));
      this.state.stock[good] += accepted;
    }
    if (accepted < amount) this.reportFull(good, at);
    return accepted;
  }

  /**
   * Handelsware, deren Platz reserviert war. Schrumpft das Lager unterwegs, liegt sie kurz über der Kapazität,
   * statt verloren zu gehen.
   */
  store(key: StockKey, amount: number): void { addStock(this.state, key, amount); }

  /** Legt Ware zurück, soweit Platz ist, ohne ein volles Lager zu melden. */
  putBack(good: GoodId, amount: number): void {
    this.state.stock[good] += Math.min(amount, this.space(good));
  }

  reportFull(good: GoodId, at: TilePos | null): void {
    if (this.space(good) >= 1) return;
    this.announcer.repeat(`full-${good}`, { kind: 'storageFull', good, at });
  }

  setConversion(percent: number): void {
    if (!Number.isFinite(percent)) return;
    this.state.specialToFoodPercent = Math.round(Math.min(100, Math.max(0, percent)));
  }

  convertNow(): CommandResult {
    const { stock } = this.state;
    if (stock.special < 1) return { ok: false, reason: 'nothingToConvert' };
    const units = Math.min(Math.floor(stock.special), Math.floor(this.foodSpaceForConversion() / FOOD_PER_SPECIAL));
    if (units < 1) return { ok: false, reason: 'storageFull' };
    stock.special -= units;
    stock.food += units * FOOD_PER_SPECIAL;
    return { ok: true };
  }

  private get state(): StorageState { return this.settlement.storage; }

  private space(good: GoodId): number {
    return Math.max(0, this.state.capacityPerGood - this.state.stock[good]);
  }

  /** Die Umwandlung nimmt niemandem den schon zugesagten Platz für Nahrung weg. */
  private foodSpaceForConversion(): number {
    return Math.max(0, this.space('food') - this.claims.total(ClaimKind.StockIn, this.claimId('food')));
  }

  /** Eine Einheit im eingestellten Verhältnis umwandeln oder einlagern. */
  private acceptSpecial(): boolean {
    const { stock, specialToFoodPercent } = this.state;
    // Was nicht mehr ins Lager passt, wird ganz zu Nahrung, außer der Konverter ist ausgeschaltet.
    const isOverflow = specialToFoodPercent > 0 && this.space('special') < 1;
    const share = this.conversionShare + (isOverflow ? 100 : specialToFoodPercent) / 100;
    if (share >= 1 - 1e-9 && this.foodSpaceForConversion() >= FOOD_PER_SPECIAL) {
      stock.food += FOOD_PER_SPECIAL;
      this.conversionShare = Math.max(0, share - 1);
      return true;
    }
    if (this.space('special') < 1) return false;
    stock.special += 1;
    this.conversionShare = Math.min(1, share);
    return true;
  }
}
