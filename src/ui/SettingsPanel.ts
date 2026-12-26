import type { GameController, SimState } from '../core/contracts';
import { el, iconButton, setAttr, type HudPart } from './dom';
import { createSettingsStore, type SettingsStore } from './settingsStore';

/** Ein Schalter. Eine weitere Einstellung ist ein weiterer Eintrag in SETTINGS. */
interface Setting {
  id: string;
  label: string;
  text: string;
  read(state: SimState): boolean;
  write(game: GameController, value: boolean): void;
}

export const SETTINGS: readonly Setting[] = [
  {
    id: 'autoOperators',
    label: 'Betreiber automatisch zuweisen',
    text: 'Der nächste freie Bürger mit passendem Beruf übernimmt ein Gebäude ohne Betreiber von selbst, '
      + 'sonst teilst du alle im Gebäudemenü ein.',
    read: ({ options }) => options.autoOperators,
    write: (game, value) => game.setAutoOperators(value),
  },
];

/** Stellt beim Start wieder her, was der Spieler zuletzt gewählt hat. */
export function restoreSettings(game: GameController, store: SettingsStore): void {
  for (const { id, read, write } of SETTINGS) {
    const saved = store.read(id);
    if (saved !== undefined && saved !== read(game.state)) write(game, saved);
  }
}

export interface SettingsPanel extends HudPart {
  /** Für die Tastaturbedienung: Von hier führt Tab weiter durch das HUD. */
  focus(): void;
}

export function createSettingsPanel(
  game: GameController, onClose: () => void, store: SettingsStore = createSettingsStore(),
): SettingsPanel {
  restoreSettings(game, store);
  const element = el('section', 'hud-card hud-panel hud-settings');
  element.id = 'hud-panel-settings';
  element.setAttribute('aria-label', 'Einstellungen');
  const header = el('header', 'hud-panel-header');
  header.append(el('h2', 'hud-title', 'Einstellungen'), iconButton('close', 'Einstellungen schließen', onClose, 'cancel'));

  const switches = SETTINGS.map((setting) => {
    const button = el('button', 'hud-setting');
    button.type = 'button';
    button.setAttribute('role', 'switch');
    const label = el('strong', '', setting.label);
    const text = el('small', '', setting.text);
    text.id = `hud-setting-${setting.id}`;
    button.setAttribute('aria-label', setting.label);
    button.setAttribute('aria-describedby', text.id);
    button.append(label, el('span', 'hud-switch'), text);
    button.addEventListener('click', () => setting.write(game, !setting.read(game.state)));
    return { setting, button };
  });
  element.append(header, ...switches.map(({ button }) => button));

  const show = (): void => {
    for (const { setting, button } of switches) setAttr(button, 'aria-checked', String(setting.read(game.state)));
  };
  show();
  const offs = [
    game.on('optionsChanged', () => {
      for (const { setting } of switches) store.write(setting.id, setting.read(game.state));
      show();
    }),
    game.on('stateReplaced', show),
  ];
  return {
    element,
    focus: () => switches[0]?.button.focus({ preventScroll: true }),
    update: () => undefined,
    destroy: () => offs.forEach((off) => off()),
  };
}
