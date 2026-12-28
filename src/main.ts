import './style.css';
import { artPicture } from './assets/artRegistry';
import { GameEngine } from './core/GameEngine';

const DEFAULT_SEED = 20261225;
/** So lange bleibt der Ladebildschirm mindestens stehen, sonst blitzt er nur auf. */
const LOADING_MIN_MS = 1200;

function requireElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} fehlt in index.html`);
  return element;
}

function readSeed(): number {
  const value = Number(new URLSearchParams(location.search).get('seed'));
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_SEED;
}

/** Ladebildschirm über allem, bis die Welt gemalt ist. */
function showLoading(): { element: HTMLElement; line: HTMLElement } {
  const element = document.createElement('div');
  element.className = 'loading';
  const card = document.createElement('div');
  card.className = 'loading-card';
  const title = document.createElement('h1');
  title.textContent = 'Triadia';
  const line = document.createElement('p');
  line.setAttribute('role', 'status');
  line.textContent = 'Deine Welt wird gemalt …';
  card.append(title, line);
  element.append(artPicture('mainMenu', 'loading-art'), card);
  document.body.append(element);
  return { element, line };
}

const loading = showLoading();
GameEngine.start(requireElement('game'), requireElement('hud'), readSeed()).then(() => {
  const { element } = loading;
  // performance.now() zählt ab dem Öffnen der Seite.
  setTimeout(() => {
    element.classList.add('loading-done');
    // Unabhängig vom Ende der Animation, die im Hintergrundfenster ausbleiben kann.
    setTimeout(() => element.remove(), 700);
  }, Math.max(0, LOADING_MIN_MS - performance.now()));
}).catch((error: unknown) => {
  console.error(error);
  loading.line.textContent = 'Triadia konnte nicht starten. Bitte lade die Seite neu oder nutze einen Browser mit WebGL2.';
});
