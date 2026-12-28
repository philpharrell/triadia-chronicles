import { NATION_IDS, type GameController, type NationId } from '../core/contracts';
import { artPicture } from '../assets/artRegistry';
import { NATIONS } from '../data/nations';
import { inkOn } from './colors';
import { el, setPressed, setText, setTip, type HudPart } from './dom';
import { icon } from './icons';

export function createNationSwitcher(game: GameController): HudPart {
  const element = el('section', 'hud-card hud-panel hud-nations');
  element.id = 'hud-panel-nation';
  element.setAttribute('aria-label', 'Vorschau der Völker');
  element.append(el('h2', 'hud-heading', 'Völker ansehen'));

  const buttons = NATION_IDS.map((id) => {
    const nation = NATIONS[id];
    const button = el('button', 'hud-nation');
    button.type = 'button';
    const crest = el('span', 'hud-crest');
    crest.style.background = nation.colors.primary;
    crest.style.color = inkOn(nation.colors.primary);
    crest.append(icon(id));
    const text = el('span', 'hud-nation-text');
    text.append(el('strong', '', nation.name), el('small', '', nation.tagline));
    button.append(crest, text);
    setTip(button, `Dorf als ${nation.name} ansehen`);
    // Die Taste wählt nicht dieses Volk, sondern schaltet weiter. Der Tooltip nennt sie deshalb als Zusatz.
    button.dataset.tipNote = 'nation';
    button.addEventListener('click', () => game.setNation(id));
    element.append(button);
    return { id, button };
  });

  const about = el('div', 'hud-nation-about');
  const picture = el('div', 'hud-nation-picture');
  const story = el('p');
  const bonus = el('p', 'hud-nation-bonus');
  about.append(bonus, picture, story);
  element.append(about);
  let pictured: NationId | null = null;
  // Das große Bild lädt erst, wenn jemand die Karte wirklich öffnet.
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) showPicture();
  });
  const showPicture = (): void => {
    if (pictured === game.realm.nation) return;
    pictured = game.realm.nation;
    picture.replaceChildren(artPicture(pictured, 'hud-nation-art'));
  };
  observer.observe(picture);

  const show = (nation: NationId): void => {
    setText(story, NATIONS[nation].description);
    setText(bonus, `Stärke: ${NATIONS[nation].bonusText}`);
    if (pictured !== null) showPicture();
    for (const entry of buttons) setPressed(entry.button, entry.id === nation);
  };
  show(game.realm.nation);
  const offs = [
    game.on('nationChanged', ({ nation }) => show(nation)),
    game.on('stateReplaced', () => show(game.realm.nation)),
  ];
  return { element, update: () => undefined, destroy: () => { observer.disconnect(); offs.forEach((off) => off()); } };
}
