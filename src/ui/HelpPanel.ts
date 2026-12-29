import { el, iconButton, type HudPart } from './dom';
import { HOTKEYS, type HudAction } from './hotkeys';
import { createKeyCaps } from './Tooltip';

type Row = readonly [action: string, how: string];
interface Group { title: string; rows: readonly Row[] }

const MOUSE: Group = {
  title: 'Maus',
  rows: [
    ['Auswählen', 'Linksklick'],
    ['Mehrere auswählen', 'mit links einen Rahmen ziehen'],
    ['Auswahl ergänzen', 'Umschalt und Klick oder Rahmen'],
    ['Alle gleichen', 'Doppelklick auf Bürger oder Einheit'],
    ['Losschicken', 'Rechtsklick auf das Ziel'],
    ['Angreifen, nur im Krieg', 'Rechtsklick auf Gegner oder Gebäude'],
    ['Außenposten besetzen', 'Fernkämpfer wählen, Rechtsklick darauf'],
    ['Gebäude setzen', 'Klick, mit Umschalt gleich weiterbauen'],
    ['Bauen abbrechen', 'Rechtsklick'],
    ['Baum oder Felsen wegräumen', 'anklicken, dann „Baum fällen“'],
    ['Kontextmenü', 'Rechtsklick ohne Auswahl'],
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
    ['Haus drehen', 'auf „Drehen“ unten tippen'],
    ['Schnell reisen', 'auf der Minimap ziehen'],
  ],
};
/** Kurze Antworten auf Fragen, die beim ersten Spielen aufkommen. */
const TOPICS: readonly (readonly [title: string, text: string])[] = [
  ['Berufe', 'Jeder neue Bürger ist Träger. In der Schule lernt er einen anderen Beruf. Ein Gelehrter braucht dafür viel länger als ein Wirt.'],
  ['Gold', 'Einmal je Spielminute zahlen deine Bürger Steuern, und Gebäude und Truppen kosten Gold. Ein Klick auf das Gold oben zeigt die Rechnung.'],
  ['Handel', 'Auf dem Marktplatz stellst du je Ware ein, ob du kaufst oder verkaufst. Dein Händler läuft dann selbst los.'],
  ['Nachbarn', 'Sie greifen nie von sich aus an. Krieg gibt es nur, wenn du ihn erklärst. Beenden kannst du ihn mit einer besetzten Botschaft.'],
  ['Truppen', 'Eine Mine macht Eisen, die Schmiede daraus Waffen. In der Kaserne wird aus einem freien Träger eine Einheit.'],
];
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

function topicSection(): HTMLElement {
  const element = el('section', 'hud-help-group');
  const list = el('div', 'hud-topics');
  list.append(...TOPICS.map(([title, text]) => {
    const line = el('p');
    line.append(el('strong', '', `${title}: `), text);
    return line;
  }));
  element.append(el('h3', 'hud-heading', 'Kurz erklärt'), list);
  return element;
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
      groups.replaceChildren(textSection(TOUCH), topicSection());
      return;
    }
    const pointing = el('div', 'hud-help-pointing');
    pointing.append(textSection(MOUSE), textSection(TRACKPAD));
    const reading = el('div');
    reading.append(keyboardSection(), topicSection());
    groups.replaceChildren(pointing, reading);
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
