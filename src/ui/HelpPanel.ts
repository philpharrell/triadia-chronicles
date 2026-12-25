import { el, iconButton, type HudPart } from './dom';
import { HOTKEYS, type HudAction } from './hotkeys';
import { createKeyCaps } from './Tooltip';

type Row = readonly [action: string, how: string];
interface Group { title: string; rows: readonly Row[] }

const MOUSE: Group = {
  title: 'Maus',
  rows: [
    ['Auswählen', 'Linksklick'],
    ['Mehrere Bürger', 'mit links einen Rahmen ziehen'],
    ['Auswahl ergänzen', 'Umschalt und Klick oder Rahmen'],
    ['Gleicher Beruf', 'Doppelklick auf einen Bürger'],
    ['Bürger losschicken', 'Rechtsklick auf das Ziel'],
    ['Gebäude setzen', 'Klick, mit Umschalt gleich weiterbauen'],
    ['Bauen abbrechen', 'Rechtsklick'],
    ['Kontextmenü', 'Rechtsklick ohne gewählte Bürger'],
    ['Karte bewegen', 'mit rechts oder Mausrad gedrückt ziehen'],
    ['Zoomen', 'Mausrad drehen'],
  ],
};
const TRACKPAD: Group = {
  title: 'Trackpad',
  rows: [
    ['Karte bewegen', 'mit zwei Fingern schieben'],
    ['Zoomen', 'zwei Finger spreizen oder zusammenziehen'],
    ['Rechtsklick', 'mit zwei Fingern klicken oder Ctrl und Klick'],
  ],
};
const TOUCH: Group = {
  title: 'Touch',
  rows: [
    ['Karte bewegen', 'mit einem Finger ziehen'],
    ['Zoomen', 'zwei Finger spreizen'],
    ['Auswählen', 'antippen'],
    ['Gebäude setzen', 'Platz antippen, dann noch einmal'],
    ['Schnell reisen', 'auf der Minimap ziehen'],
  ],
};
/** Diese Tasten wertet die Kamera der Engine selbst aus. */
const CAMERA_KEYS: readonly { label: string; caps: readonly string[] }[] = [
  { label: 'Karte bewegen', caps: ['W A S D', '← ↑ ↓ →'] },
  { label: 'Zoomen', caps: ['+', '−'] },
];

function describeRow(label: string, value: Node | string): HTMLElement {
  const row = el('div');
  const detail = el('dd');
  detail.append(value);
  row.append(el('dt', '', label), detail);
  return row;
}

function section(title: string, rows: readonly HTMLElement[], className = ''): HTMLElement {
  const element = el('section', `hud-help-group ${className}`.trim());
  const list = el('dl', 'hud-rows');
  list.append(...rows);
  element.append(el('h3', 'hud-heading', title), list);
  return element;
}

const textSection = ({ title, rows }: Group): HTMLElement =>
  section(title, rows.map(([action, how]) => describeRow(action, how)));

function keyboardSection(): HTMLElement {
  const camera = CAMERA_KEYS.map(({ label, caps }) => {
    const keys = el('span', 'hud-keys');
    keys.append(...caps.map((cap) => el('kbd', '', cap)));
    return describeRow(label, keys);
  });
  const hud = (Object.keys(HOTKEYS) as HudAction[]).map((action) => describeRow(HOTKEYS[action].label, createKeyCaps(action)));
  return section('Tastatur', [...camera, ...hud], 'hud-help-keys');
}

export interface HelpPanel extends HudPart {
  /** Für die Tastaturbedienung: Von hier führt Tab weiter durch das HUD. */
  focus(): void;
}

export function createHelpPanel(onClose: () => void): HelpPanel {
  const element = el('section', 'hud-card hud-panel hud-help');
  element.id = 'hud-panel-help';
  element.setAttribute('aria-label', 'Steuerung');
  const header = el('header', 'hud-inspector-header');
  const close = iconButton('close', 'Steuerung schließen', onClose, 'cancel');
  header.append(el('h2', 'hud-title', 'Steuerung'), close);
  const groups = el('div', 'hud-help-groups');
  element.append(header, groups);

  const touch = window.matchMedia('(pointer: coarse)');
  const fill = (): void => {
    if (touch.matches) {
      groups.replaceChildren(textSection(TOUCH));
      return;
    }
    const pointing = el('div', 'hud-help-pointing');
    pointing.append(textSection(MOUSE), textSection(TRACKPAD));
    groups.replaceChildren(pointing, keyboardSection());
  };
  fill();
  touch.addEventListener('change', fill);
  return {
    element,
    focus: () => close.focus({ preventScroll: true }),
    update: () => undefined,
    destroy: () => touch.removeEventListener('change', fill),
  };
}
