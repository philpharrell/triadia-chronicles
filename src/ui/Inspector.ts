import type { GameController, Selection } from '../core/contracts';
import { createThrottle, el, iconButton, setAttr, setHidden, setText, setTip, type HudPart } from './dom';
import { createGroupList } from './GroupList';
import { icon } from './icons';
import { describeSelection, type InspectorModel } from './inspectorContent';
import { selectionPlace } from './selectionTools';

export function createInspector(game: GameController): HudPart {
  const element = el('section', 'hud-card hud-panel hud-inspector');
  element.setAttribute('aria-label', 'Auswahl');
  const crest = el('span', 'hud-crest');
  const title = el('h2', 'hud-title');
  const subtitle = el('p', 'hud-subtitle');
  const heading = el('div', 'hud-inspector-heading');
  heading.append(title, subtitle);
  const header = el('header', 'hud-inspector-header');
  header.append(crest, heading);

  const description = el('p', 'hud-description');
  const meterLabel = el('span');
  const meterValue = el('span');
  const meterFill = el('span', 'hud-meter-fill');
  const meterBar = el('div', 'hud-meter-bar');
  meterBar.append(meterFill);
  const meterText = el('div', 'hud-meter-text');
  meterText.append(meterLabel, meterValue);
  const meter = el('div', 'hud-meter');
  meter.append(meterText, meterBar);
  const about = el('div', 'hud-about');
  about.append(description, meter);
  const list = el('dl', 'hud-rows');
  const body = el('div', 'hud-inspector-body');
  body.append(about, list);
  const group = createGroupList(game);
  const touch = window.matchMedia('(pointer: coarse)');

  const centre = el('button', 'hud-btn hud-wide', 'Zentrieren');
  centre.type = 'button';
  centre.prepend(icon('target'));
  setTip(centre, 'Kamera auf die Auswahl richten', 'centre');
  centre.addEventListener('click', () => {
    const place = selectionPlace(game.state, game.selection);
    if (place) game.camera.focus({ x: place.x, y: place.y });
  });
  const release = el('button', 'hud-btn hud-quiet', 'Auswahl aufheben');
  release.type = 'button';
  setTip(release, 'Gruppe loslassen', 'cancel');
  release.addEventListener('click', () => game.select(null));
  const actions = el('div', 'hud-inspector-actions');
  actions.append(centre, release);
  const close = iconButton('close', 'Auswahl aufheben', () => game.select(null), 'cancel');
  close.classList.add('hud-close');
  element.append(header, body, group.element, actions, close);

  const rows: { row: HTMLElement; label: HTMLElement; value: HTMLElement }[] = [];
  const rowAt = (index: number): (typeof rows)[number] => {
    const existing = rows[index];
    if (existing) return existing;
    const created = { row: el('div'), label: el('dt'), value: el('dd') };
    created.row.append(created.label, created.value);
    list.append(created.row);
    rows.push(created);
    return created;
  };

  const show = (next: InspectorModel): void => {
    setText(title, next.title);
    setText(subtitle, next.subtitle);
    setText(description, next.description);
    setHidden(description, next.description === '');
    setHidden(meter, next.meter === null);
    setHidden(about, next.description === '' && next.meter === null);
    if (next.meter) {
      const percent = Math.round(Math.min(1, Math.max(0, next.meter.value)) * 100);
      setText(meterLabel, next.meter.label);
      setText(meterValue, `${percent} %`);
      if (meterFill.dataset.percent !== String(percent)) {
        meterFill.dataset.percent = String(percent);
        meterFill.style.transform = `scaleX(${percent / 100})`;
      }
    }
    next.rows.forEach(([label, value], index) => {
      const entry = rowAt(index);
      setText(entry.label, label);
      setText(entry.value, value);
    });
    rows.forEach((entry, index) => setHidden(entry.row, index >= next.rows.length));
    if (centre.disabled !== (next.place === null)) centre.disabled = next.place === null;
  };

  const refresh = (): void => {
    const { selection } = game;
    if (!selection) return;
    if (selection.kind === 'citizens') {
      const count = group.show(selection.ids);
      if (count < selection.ids.length) return;
      setText(title, `${count} Bürger`);
      setText(subtitle, touch.matches ? 'Gruppe' : 'Rechtsklick schickt die Gruppe los');
      centre.disabled = false;
      return;
    }
    const model = describeSelection(game.state, selection);
    if (model) show(model);
    else game.select(null);
  };

  const onSelection = (selection: Selection | null): void => {
    setHidden(element, selection === null);
    if (!selection) return;
    const many = selection.kind === 'citizens';
    setHidden(body, many);
    setHidden(group.element, !many);
    setHidden(release, !many);
    setHidden(close, many);
    if (crest.dataset.kind !== selection.kind) {
      setAttr(crest, 'data-kind', selection.kind);
      crest.replaceChildren(icon(selection.kind));
    }
    body.scrollTop = 0;
    refresh();
  };
  onSelection(game.selection);

  const due = createThrottle(0.2);
  const offs = [
    game.on('selectionChanged', ({ selection }) => onSelection(selection)),
    game.on('nationChanged', refresh),
  ];
  return {
    element,
    update: (dt) => { if (due(dt)) refresh(); },
    destroy: () => offs.forEach((off) => off()),
  };
}
