/** Eigene Strichsymbole, 24×24, Farbe über currentColor. */
const PATHS = {
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3.2"/>',
  play: '<path d="M8 5.6v12.8L18.2 12z" fill="currentColor"/>',
  fast: '<path d="M4.5 6.4v11.2l7.6-5.6zM12.4 6.4v11.2L20 12z" fill="currentColor"/>',
  faster: '<path d="M2.6 7.4v9.2L8.8 12zM9 7.4v9.2l6.2-4.6zM15.4 7.4v9.2l6-4.6z" fill="currentColor"/>',
  fog: '<path d="M7.2 14.5a3.9 3.9 0 1 1 .7-7.7 5 5 0 0 1 9.3 1.6 3.1 3.1 0 0 1-.4 6.1z"/><path d="M5 18h9M17 18h2M8 21h8"/>',
  world: '<circle cx="11" cy="13" r="7.5"/><path d="M4 11c3 1 4.5 3 4 5.5M12 5.6c-1 3 1 4 3 4.4s3 2 2.2 4.5M19.5 2v5M17 4.5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M3.5 11.5 12 4l8.5 7.5M6 9.8V20h12V9.8M10 20v-5.5h4V20"/>',
  help: '<path d="M8.3 9a3.7 3.7 0 1 1 5.7 3.1c-1.3.9-2 1.5-2 2.9"/><circle cx="12" cy="18.8" r=".9" fill="currentColor"/>',
  map: '<path d="m3.5 6.5 5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2zM9 4.5v13M15 6.5v13"/>',
  banner: '<path d="M6 3v18M6 4.5h12.5L15.5 9l3 4.5H6"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  target: '<circle cx="12" cy="12" r="6"/><path d="M12 2.5V8M12 16v5.5M2.5 12H8M16 12h5.5"/>',
  azurier: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  sylvaris: '<path d="M5 19C4 10 9 4.5 19.5 4.5 20 15 14.5 20 5 19zM5 19l8.5-8.5M9 15v-4M9 15h4"/>',
  khitari: '<path d="m12 2.8 4.3 2.5v5L12 12.8l-4.3-2.5v-5zM7.7 10.3l-4 2.4v5L8 20.2l4-2.5v-4.9M16.3 10.3l4 2.4v5L16 20.2l-4-2.5"/>',
  tile: '<path d="m12 6 9 5-9 5-9-5zM3 15l9 5 9-5"/>',
  node: '<path d="M12 3 6.5 10H9l-4 5.5h14L15 10h2.5zM12 15.5V21"/>',
  building: '<path d="M4 20V10l8-6 8 6v10zM9.5 20v-6h5v6"/>',
  animal: '<circle cx="6" cy="11" r="1.8"/><circle cx="10" cy="6.5" r="1.9"/><circle cx="14.5" cy="6.5" r="1.9"/><circle cx="18.3" cy="11" r="1.8"/><path d="M12.2 11.5c-2.5 0-5 3.5-4.7 5.7.4 2.5 3 1.5 4.7 1.5s4.3 1 4.7-1.5c.3-2.2-2.2-5.7-4.7-5.7z"/>',
  citizen: '<circle cx="12" cy="7.5" r="3.8"/><path d="M4.5 20.5c.5-5 3.5-7 7.5-7s7 2 7.5 7z"/>',
  citizens: '<circle cx="9" cy="8.5" r="3.3"/><path d="M2.5 19.5c.4-4.3 3-6 6.5-6s6.1 1.7 6.5 6zM15.2 5.5a3.3 3.3 0 1 1 .8 6.3M17.5 13.8c2.4.5 3.8 2.3 4 5.7h-2.5"/>',
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'hud-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = PATHS[name];
  return svg;
}
