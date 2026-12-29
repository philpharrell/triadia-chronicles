/** Einzige Liste aller HUD-Tasten. Tastatursteuerung, Tooltips und Hilfe lesen dieselben Einträge. */
export type HudAction =
  | 'pause' | 'speed1' | 'speed2' | 'speed4' | 'village' | 'centre' | 'nextCitizen' | 'previousCitizen'
  | 'allCitizens' | 'allUnits' | 'patrol' | 'halt' | 'nextCity' | 'build' | 'turn' | 'research' | 'overview' | 'neighbours'
  | 'fog' | 'nation' | 'settings' | 'help' | 'cancel';

export interface Hotkey {
  /** Wert von KeyboardEvent.key, Buchstaben klein. */
  key: string;
  shift?: boolean;
  /** Cmd auf dem Mac, sonst Strg. */
  command?: boolean;
  /** Darf bei gehaltener Taste wiederholen. */
  repeat?: boolean;
  /** Gehört einem mit der Tastatur angesteuerten Bedienelement, falls eins den Fokus hat. */
  yieldsToFocus?: boolean;
  /** Beschreibung in der Steuerungshilfe. */
  label: string;
}

export const HOTKEYS: Readonly<Record<HudAction, Hotkey>> = {
  pause: { key: ' ', yieldsToFocus: true, label: 'Pause und weiter' },
  speed1: { key: '1', label: 'Normales Tempo' },
  speed2: { key: '2', label: 'Doppeltes Tempo' },
  speed4: { key: '3', label: 'Vierfaches Tempo' },
  village: { key: 'h', label: 'Zum Dorf' },
  centre: { key: 'c', label: 'Auswahl zentrieren' },
  nextCitizen: { key: 'Tab', repeat: true, yieldsToFocus: true, label: 'Nächster Bürger' },
  previousCitizen: { key: 'Tab', shift: true, repeat: true, yieldsToFocus: true, label: 'Voriger Bürger' },
  allCitizens: { key: 'a', command: true, label: 'Alle Bürger auswählen' },
  allUnits: { key: 'q', label: 'Alle Truppen auswählen' },
  patrol: { key: 'p', label: 'Truppen auf Patrouille schicken' },
  halt: { key: 'x', label: 'Truppen anhalten' },
  nextCity: { key: 'n', label: 'Nächste Stadt' },
  build: { key: 'b', label: 'Baumenü' },
  turn: { key: 'r', label: 'Haus beim Bauen drehen' },
  research: { key: 't', label: 'Forschung, Technologien' },
  overview: { key: 'u', label: 'Stadtübersicht' },
  neighbours: { key: 'g', label: 'Nachbarvölker, Gespräche' },
  fog: { key: 'f', label: 'Nebel ein und aus' },
  nation: { key: 'v', label: 'Völker ansehen' },
  settings: { key: 'e', label: 'Einstellungen' },
  help: { key: '?', label: 'Steuerung anzeigen' },
  cancel: { key: 'Escape', label: 'Schließen, Abbrechen' },
};

const ACTIONS = Object.keys(HOTKEYS) as HudAction[];
const KEY_NAMES: Readonly<Record<string, string>> = { ' ': 'Leertaste', Escape: 'Esc' };

export type KeyPress = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>;

function matches({ key, shift = false, command = false }: Hotkey, event: KeyPress): boolean {
  const pressed = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (pressed !== key || event.altKey) return false;
  if (command ? event.ctrlKey === event.metaKey : event.ctrlKey || event.metaKey) return false;
  // Bei Zeichen wie „?“ gehört Umschalt je nach Tastaturbelegung schon zur Eingabe.
  return event.shiftKey === shift || !/^([a-z]|Tab)$/.test(key);
}

export function actionFor(event: KeyPress): HudAction | null {
  return ACTIONS.find((action) => matches(HOTKEYS[action], event)) ?? null;
}

/** Tastenbeschriftung, wie sie auf der Tastatur steht. */
export function keyCaps(action: HudAction, mac: boolean): readonly string[] {
  const { key, shift, command } = HOTKEYS[action];
  const caps: string[] = [];
  if (command) caps.push(mac ? '⌘' : 'Strg');
  if (shift) caps.push(mac ? '⇧' : 'Umschalt');
  caps.push(KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key));
  return caps;
}

/** Schreibweise für aria-keyshortcuts. */
export function ariaShortcut(action: HudAction): string {
  const { key, shift, command } = HOTKEYS[action];
  const name = `${shift ? 'Shift+' : ''}${key === ' ' ? 'Space' : key.length === 1 ? key.toUpperCase() : key}`;
  return command ? `Meta+${name} Control+${name}` : name;
}

export const isMac = (): boolean => /Mac|iPhone|iPad/.test(navigator.userAgent);
