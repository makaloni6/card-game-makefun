// Small pictograms for what a card or an intent does (hit, block, burn, heal, weaken, thorns,
// lens, kindle), so the intent bubble and card faces read as icons plus numbers.

const PATHS = {
  strike: '<path d="M20 2.5 21.5 4 9.6 15.9l-1.5-1.5Z"/><path d="M6.2 13.4l4.4 4.4-1.4 1.4-1.6-1.6-3.3 3.3-1.4-1.4 3.3-3.3-1.4-1.4Z"/>',
  guard: '<path d="M12 2 20 5v6c0 5.5-3.5 9.5-8 11-4.5-1.5-8-5.5-8-11V5Z"/>',
  burn: '<path d="M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-4 3-6 4-9 1 3 2 4 3 4 0-3-1-5 0-8Z"/>',
  mend: '<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13Z"/>',
  weaken: '<path d="M10.5 3h3v10.5l3.4-3.4 2.1 2.1-7 7-7-7 2.1-2.1 3.4 3.4Z"/>',
  thorns: '<path d="M12 2 14.6 8.8 21.5 8l-5 5 3 8-7.5-4-7.5 4 3-8-5-5 6.9.8Z"/>',
  lens: '<path d="M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3Zm0 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z"/>',
  kindle: '<path d="M9 2h6v2H9Zm-2 3h10l1 13H6Zm1 14h8v3H8Z"/><path fill="rgba(255,255,255,.7)" d="M12 8c1 2 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-2 1.5-3 2.5-5Z"/>',
  life: '<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13Z"/>',
  deck: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm1 3v12h9V6Z"/>',
  discard: '<path d="M4 7h16l-1.5 14h-13ZM9 2h6l1 3H8Z"/>',
};

/** An effect pictogram as inline SVG in the current text colour unless a colour is given. */
export function effectIcon(kind, size = 20, color = 'currentColor') {
  const body = PATHS[kind] ?? PATHS.strike;
  return `<svg class="fx-icon fx-${kind}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${color}" aria-hidden="true">${body}</svg>`;
}

/** Colours used for each effect's numbers across the table. */
export const EFFECT_COLORS = {
  strike: '#ff8a6b',
  guard: '#8cc8ff',
  burn: '#ffb347',
  mend: '#7dffa8',
  weaken: '#c9a2ff',
  thorns: '#9cf07a',
  lens: '#ffe27a',
  kindle: '#ffe27a',
};
