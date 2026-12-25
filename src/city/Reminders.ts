/** Ein Zustand muss kurz anhalten, bevor er gemeldet wird: Der Betreiber könnte schon gerufen sein. */
const GRACE_SECONDS = 2;
const REPEAT_SECONDS = 45;

/** Sorgt dafür, dass Dauerzustände höchstens alle 45 Spielsekunden erneut gemeldet werden. */
export class Reminders {
  private readonly since = new Map<string, number>();
  private readonly last = new Map<string, number>();

  /** Jeden Schritt aufrufen. Liefert true, wenn jetzt gemeldet werden soll. */
  due(key: string, active: boolean, now: number): boolean {
    if (!active) {
      this.since.delete(key);
      return false;
    }
    const since = this.since.get(key) ?? now;
    this.since.set(key, since);
    return now - since >= GRACE_SECONDS && this.claim(key, now);
  }

  /** Für einmalige Vorgänge, die sich nicht in kurzer Folge wiederholen sollen. */
  claim(key: string, now: number): boolean {
    const last = this.last.get(key);
    if (last !== undefined && now - last < REPEAT_SECONDS) return false;
    this.last.set(key, now);
    return true;
  }

  forget(key: string): void {
    this.since.delete(key);
    this.last.delete(key);
  }
}
