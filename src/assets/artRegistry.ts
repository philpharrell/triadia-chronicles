/**
 * Zentrale Liste der großen Bilder in public/assets/art. Eine Datei lässt sich jederzeit unter demselben Namen
 * überschreiben. Fehlt sie oder ist sie nicht lesbar, bleibt ihr Farbverlauf stehen.
 */
import type { NationId } from '../core/contracts';

export type ArtId = 'mainMenu' | 'tribes' | NationId | 'evening';

interface ArtDef {
  file: string;
  /** Beschreibung für Vorleseprogramme. Leer bei reiner Zierde. */
  alt: string;
  /** Himmel, Mitte und Boden des Ersatzverlaufs. */
  fallback: readonly [string, string, string];
}

export const ARTWORKS: Readonly<Record<ArtId, ArtDef>> = {
  /** Ladebildschirm und Hauptmenü. */
  mainMenu: { file: 'bg-main-menu.jpeg', alt: '', fallback: ['#f3cf9a', '#b98d5e', '#5d6e38'] },
  /** Einleitung und Völkerwahl. */
  tribes: { file: 'art-tribes-overview.jpeg', alt: 'Die drei Völker von Triadia', fallback: ['#cfe3e6', '#8fae6b', '#5d6e38'] },
  /** Völkerkarte und Kampagne. */
  azurier: { file: 'art-azurier.jpeg', alt: 'Ein Dorf der Azurier mit warmen Rundhäusern', fallback: ['#cfe3f2', '#5fa8e0', '#8a5f3a'] },
  sylvaris: { file: 'art-sylvaris.jpeg', alt: 'Ein Tempel der Sylvaris im Wald', fallback: ['#dcebd0', '#2f8a4e', '#6b5a34'] },
  khitari: { file: 'art-khitari.jpeg', alt: 'Ein Wabendorf der Khitari', fallback: ['#d5e8ea', '#d98e1f', '#5b3a1e'] },
  /** Sieg, Frieden und Endlosspiel. */
  evening: { file: 'bg-evening-victory.jpeg', alt: '', fallback: ['#e7a36c', '#8a5a6a', '#2f3b4a'] },
};

export const artUrl = (id: ArtId): string => `${import.meta.env.BASE_URL}assets/art/${ARTWORKS[id].file}`;

/** Füllt seinen Rahmen mit dem Bild. Der Verlauf liegt darunter, bis das Bild geladen ist oder falls es fehlt. */
export function artPicture(id: ArtId, className: string): HTMLElement {
  const { alt, fallback } = ARTWORKS[id];
  const frame = document.createElement('div');
  frame.className = `art ${className}`;
  frame.style.background = `linear-gradient(${fallback.join(', ')})`;
  const image = document.createElement('img');
  image.alt = alt;
  image.decoding = 'async';
  image.addEventListener('error', () => image.remove());
  image.src = artUrl(id);
  frame.append(image);
  return frame;
}
