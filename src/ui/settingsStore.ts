/** Einstellungen des Spielers im Browser. Ist der Speicher gesperrt oder voll, gelten sie nur bis zum Neuladen. */
const STORAGE_KEY = 'triadia.settings';

export interface SettingsStore {
  /** Undefined, wenn dazu noch nichts gespeichert ist. */
  read(id: string): boolean | undefined;
  write(id: string, value: boolean): void;
}

function parse(text: string | null): Record<string, unknown> {
  const value: unknown = text === null ? null : JSON.parse(text);
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : {};
}

/** `open` darf scheitern: Schon der Zugriff auf localStorage wirft, wenn der Browser ihn verbietet. */
export function createSettingsStore(open: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage): SettingsStore {
  let values: Record<string, unknown> = {};
  try {
    values = parse(open().getItem(STORAGE_KEY));
  } catch {
    // Ohne lesbaren Speicher gelten die Voreinstellungen.
  }
  return {
    read(id) {
      const value = values[id];
      return typeof value === 'boolean' ? value : undefined;
    },
    write(id, value) {
      values[id] = value;
      try {
        open().setItem(STORAGE_KEY, JSON.stringify(values));
      } catch {
        // Die Einstellung wirkt trotzdem, nur eben bis zum Neuladen.
      }
    },
  };
}
