import './style.css';
import { GameEngine } from './core/GameEngine';

const DEFAULT_SEED = 20261225;

function requireElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} fehlt in index.html`);
  return element;
}

function readSeed(): number {
  const value = Number(new URLSearchParams(location.search).get('seed'));
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_SEED;
}

const hudHost = requireElement('hud');
GameEngine.start(requireElement('game'), hudHost, readSeed()).catch((error: unknown) => {
  console.error(error);
  hudHost.textContent = 'Triadia konnte nicht starten. Bitte lade die Seite neu oder nutze einen Browser mit WebGL2.';
});
