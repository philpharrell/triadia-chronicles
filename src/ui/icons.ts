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
  rubble: '<path d="M3 19.5h18M5 19.5l1.5-5 4.5-.5 1.5 5.5M12 19l1.5-7 5 1.5 1 6M8.5 14l1-4.5 4 .5.5 2"/>',
  wood: '<circle cx="7.3" cy="15.8" r="4.2"/><circle cx="16.7" cy="15.8" r="4.2"/><circle cx="12" cy="7.7" r="4.2"/><circle cx="7.3" cy="15.8" r=".9" fill="currentColor"/><circle cx="16.7" cy="15.8" r=".9" fill="currentColor"/><circle cx="12" cy="7.7" r=".9" fill="currentColor"/>',
  stone: '<rect x="3" y="12.5" width="8.5" height="7" rx="1.6"/><rect x="12.5" y="12.5" width="8.5" height="7" rx="1.6"/><rect x="7" y="4.5" width="10" height="7" rx="1.6"/>',
  food: '<path d="M3.5 11C3.5 7.8 7.5 6 12 6s8.5 1.8 8.5 5c0 1.5-1 2.4-2.2 2.7V18.5H5.7v-4.8C4.5 13.4 3.5 12.5 3.5 11zM9 9.5l1.5 3M13.5 9.5l1.5 3"/>',
  mushroom: '<path d="M3.5 12.5C3.5 7.5 7.5 4 12 4s8.5 3.5 8.5 8.5zM9.5 12.5 9 18.5c0 1.2 1.3 2 3 2s3-.8 3-2l-.5-6"/><circle cx="9" cy="8.8" r="1" fill="currentColor"/><circle cx="14.5" cy="8" r="1" fill="currentColor"/>',
  cocoa: '<path d="M12 3c4.5 3 6 6.5 6 9.5S15.5 20 12 21c-3.5-1-6-5.5-6-8.5S7.5 6 12 3zM12 5c-2 3-2.6 5-2.6 7.5S10.5 18 12 21M12 5c2 3 2.6 5 2.6 7.5S13.5 18 12 21"/>',
  grub: '<path d="M3.5 15.5c0-2 1.5-3.5 3.7-3.5.2-3 2-5 4.8-5 2.5 0 4.2 1.5 4.7 3.5 2.2 0 3.8 1.8 3.8 4 0 2.5-2 4-4.5 4H8c-2.8 0-4.5-1-4.5-3zM8.5 12c1.5 1 2 3.5 1.5 6.5M12.5 7c1.5 2.5 2 7 1.2 11.5"/><circle cx="6.3" cy="15" r=".9" fill="currentColor"/>',
  carrier: '<circle cx="9" cy="6.5" r="3"/><path d="M3.5 20.5c0-5 2-8 5.5-8 1.3 0 2.3.4 3.1 1M14 14c-1.8 1.5-2.5 3-2.5 4.3 0 1.5 1.7 2.2 4.5 2.2s4.5-.7 4.5-2.2c0-1.3-.7-2.8-2.5-4.3zM14 14l-1-2.7h6L18 14"/>',
  gold: '<ellipse cx="9.5" cy="7.5" rx="6" ry="3"/><path d="M3.5 7.5v4c0 1.5 2 2.7 4.7 3M3.5 11.5v4c0 1.5 2 2.7 4.7 3"/><ellipse cx="15" cy="14" rx="5.5" ry="2.7"/><path d="M9.5 14v4c0 1.5 2.5 2.7 5.5 2.7s5.5-1.2 5.5-2.7v-4"/>',
  hammer: '<path d="M4 20.5 13 11M9.8 7.2 13.5 3.5c1.5-.3 3 .2 4 1.2l3.5 4-3.3 3.3-2.2-2.2-2 1.7z"/>',
  house: '<path d="M3.5 12.5 12 5l8.5 7.5M6 10.5V20h12v-9.5M10.2 20v-4a1.8 1.8 0 0 1 3.6 0v4M16 8.3V4.5h2v5.6"/>',
  school: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"/>',
  warehouse: '<path d="M3 20.5h18M4 20.5V9.5L12 4l8 5.5v11M7.5 20.5v-9h9v9M7.5 16h9M12 16v4.5"/>',
  plantation: '<path d="M12 20v-9M12 14.5c-4.5 0-6.5-2-6.5-6 4 0 6.5 2 6.5 6zM12 11c0-4 2-6.5 6.5-6.5 0 4.5-2.5 6.5-6.5 6.5M4 20h16"/>',
  watchtower: '<path d="M7 5.5h10V10H7zM5 10h14M8.5 10 7 20.5M15.5 10 17 20.5M8 15.5h8M6 5.5 12 2l6 3.5"/>',
  log: '<path d="M6.5 4H18a1.5 1.5 0 0 1 1.5 1.5v12a3 3 0 0 1-3 3h-10a2.5 2.5 0 0 1-2.5-2.5v-1h9.5v1a2.5 2.5 0 0 0 2.5 2.5M6.5 4v13M10 8.5h5.5M10 12.5h5.5"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4zM12 10v4.3"/><circle cx="12" cy="16.8" r=".9" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.7"/><path d="M12 11.2v5"/><circle cx="12" cy="7.9" r=".9" fill="currentColor"/>',
  train: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5V15"/>',
  demolish: '<path d="M4.5 7.5h15M9 7.5V4.5h6v3M6.5 7.5l1 13h9l1-13M10.5 11v6M13.5 11v6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M10.4 2.8h3.2l.6 2.6 1.9.8 2.3-1.4 2.2 2.3-1.4 2.2.8 1.9 2.6.6v3.2l-2.6.6-.8 1.9 1.4 2.2-2.2 2.3-2.3-1.4-1.9.8-.6 2.6h-3.2l-.6-2.6-1.9-.8-2.3 1.4-2.2-2.3 1.4-2.2-.8-1.9-2.6-.6v-3.2l2.6-.6.8-1.9-1.4-2.2 2.2-2.3 2.3 1.4 1.9-.8z" transform="translate(1 .4) scale(.917)"/>',
  swap: '<path d="M4 8.5h15l-3.5-3.5M20 15.5H5L8.5 19"/>',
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
