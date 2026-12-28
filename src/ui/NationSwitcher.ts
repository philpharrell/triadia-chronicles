import { NATION_IDS, type GameController, type NationId } from '../core/contracts';
import { artPicture } from '../assets/artRegistry';
import { NATIONS } from '../data/nations';
import { inkOn } from './colors';
import { el, iconButton, setHidden, setPressed, setText, setTip, textButton, type HudPart } from './dom';
import { icon } from './icons';
import { createQuestion } from './Question';

/** Die drei Völker zum Ansehen. Mit einem anderen Volk beginnt ein neues Spiel, darum fragt das Fenster nach. */
export function createNationSwitcher(game: GameController, onClose: () => void): HudPart {
  const element = el('section', 'hud-card hud-panel hud-nations');
  element.id = 'hud-panel-nation';
  element.setAttribute('aria-label', 'Völker');
  const header = el('header', 'hud-panel-header');
  header.append(el('h2', 'hud-title', 'Völker ansehen'), iconButton('close', 'Völker schließen', onClose, 'cancel'));
  element.append(header);
  let chosen: NationId = game.realm.nation;

  const buttons = NATION_IDS.map((id) => {
    const nation = NATIONS[id];
    const button = el('button', 'hud-nation');
    button.type = 'button';
    const crest = el('span', 'hud-crest');
    crest.style.background = nation.colors.primary;
    crest.style.color = inkOn(nation.colors.primary);
    crest.append(icon(id));
    const tagline = el('small');
    const text = el('span', 'hud-nation-text');
    text.append(el('strong', '', nation.name), tagline);
    button.append(crest, text);
    setTip(button, `${nation.name} ansehen`);
    button.addEventListener('click', () => show(id));
    element.append(button);
    return { id, button, tagline };
  });

  const about = el('div', 'hud-nation-about');
  const picture = el('div', 'hud-nation-picture');
  const story = el('p');
  const bonus = el('p', 'hud-nation-bonus');
  const start = textButton('play', '', 'hud-wide', () => {
    const { name } = NATIONS[chosen];
    question.ask(`Neues Spiel als ${name} beginnen?`, [
      'Du fängst auf derselben Karte mit einem neuen Dorf an.', 'Dein jetziges Dorf geht dabei verloren.',
    ], 'Ja, neu beginnen', () => {
      onClose();
      game.startAs(chosen);
    });
  });
  const startText = start.querySelector('span') ?? start;
  const question = createQuestion((open) => setHidden(start, open || chosen === game.realm.nation));
  about.append(bonus, start, question.element, picture, story);
  element.append(about);
  let pictured: NationId | null = null;
  // Das große Bild lädt erst, wenn jemand die Karte wirklich öffnet.
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) showPicture();
  });
  const showPicture = (): void => {
    if (pictured === chosen) return;
    pictured = chosen;
    picture.replaceChildren(artPicture(chosen, 'hud-nation-art'));
  };
  observer.observe(picture);

  function show(nation: NationId): void {
    chosen = nation;
    question.close();
    const { name, description, bonusText } = NATIONS[nation];
    setText(story, description);
    setText(bonus, `Stärke: ${bonusText}`);
    setText(startText, `Neues Spiel als ${name}`);
    setHidden(start, nation === game.realm.nation);
    if (pictured !== null) showPicture();
    for (const { id, button, tagline } of buttons) {
      setPressed(button, id === nation);
      setText(tagline, id === game.realm.nation ? `${NATIONS[id].tagline}, dein Volk` : NATIONS[id].tagline);
    }
  }
  show(chosen);
  const off = game.on('stateReplaced', () => show(game.realm.nation));
  return { element, update: () => undefined, destroy: () => { observer.disconnect(); off(); } };
}
