// The four suits of the harbor deck. Each has its own colour AND its own shape, drawn here as
// inline SVG, so a suit is told apart on a thumbnail without reading a word.

const STAR_POINTS = (() => {
  const points = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? 46 : 19;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    points.push(`${(50 + radius * Math.cos(angle)).toFixed(1)},${(53 + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return points.join(' ');
})();

export const SUITS = {
  ember: {
    key: 'ember',
    name: 'Ember',
    blurb: 'Fire drops — strikes and lingering burn',
    color: '#ff6a3d',
    deep: '#8f2412',
    light: '#ffd0a8',
    shape: '<path d="M50 4C60 26 84 40 84 64a34 34 0 0 1-68 0c0-17 11-27 17-40 4 12 9 17 15 19 1-14-3-25 2-39Z"/><path fill="rgba(255,240,200,.75)" d="M50 52c6 9 15 13 15 24a15 15 0 0 1-30 0c0-7 5-11 8-17 2 5 4 6 7 7 0-6-1-9 0-14Z"/>',
  },
  tide: {
    key: 'tide',
    name: 'Tide',
    blurb: 'Curling waves — walls of block and undertow',
    color: '#3aa0ff',
    deep: '#0f3f78',
    light: '#c4e4ff',
    shape: '<path d="M6 62c8-22 30-26 42-12 7 9 18 10 24-1-12 1-18-12-9-22 12-13 33-5 33 16 0 28-22 47-47 47C26 90 9 80 6 62Z"/><path fill="rgba(230,245,255,.7)" d="M18 70c10-6 20-4 28 3 9 8 22 8 30 0-4 12-16 18-28 18-12 0-24-8-30-21Z"/>',
  },
  thorn: {
    key: 'thorn',
    name: 'Thorn',
    blurb: 'Barbed briars — sharp hits and thorns that bite back',
    color: '#4fd16a',
    deep: '#145c26',
    light: '#c8f5cf',
    shape: '<path d="M50 3 63 38l21-11-12 28 21 37-43-15L7 92l21-37L16 27l21 11Z"/><path fill="rgba(230,255,230,.65)" d="M50 30 57 52 50 70 43 52Z"/>',
  },
  star: {
    key: 'star',
    name: 'Star',
    blurb: 'Harbor stars — mending light, lenses and sparks',
    color: '#ffc93a',
    deep: '#7a5300',
    light: '#fff0bf',
    shape: `<polygon points="${STAR_POINTS}"/><circle cx="50" cy="53" r="9" fill="rgba(255,255,235,.8)"/>`,
  },
};

export const SUIT_ORDER = ['ember', 'tide', 'thorn', 'star'];

/** The suit's shape as an SVG element, filled with its colour. */
export function suitGlyph(suitKey, size, extraClass = '') {
  const suit = SUITS[suitKey];
  return `<svg class="suit-glyph ${extraClass}" viewBox="0 0 100 100" width="${size}" height="${size}" fill="${suit.color}" aria-hidden="true">${suit.shape}</svg>`;
}
