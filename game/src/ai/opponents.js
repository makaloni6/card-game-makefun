// The three rivals of the night harbor, weakest first. Each has a temper (what it values when it
// plans a turn), a deck that leans into that temper, a life total and a crest drawn in SVG.

export const OPPONENTS = [
  {
    key: 'marro',
    name: 'Marro',
    title: 'the Brine Pilot',
    temper: 'Reckless',
    tagline: 'Swings first, chains fire, rarely guards.',
    life: 40,
    color: '#ff7a45',
    weights: { damage: 1.3, block: 0.35, heal: 0.4, burn: 0.9, weaken: 0.4, thorns: 0.5, lens: 0.6 },
    deck: [
      'ember-jab', 'ember-jab', 'wick-lash', 'wick-lash', 'harbor-blaze', 'cinder-flick', 'cinder-flick',
      'thistle-dart', 'thistle-dart', 'rosehook', 'bramble-poke', 'spray-shield', 'seawall',
    ],
    crest: '<circle cx="50" cy="50" r="44" fill="#3b1a12"/><path d="M50 14 58 40H86L63 56l9 28-22-17-22 17 9-28L14 40h28Z" fill="#ff7a45"/><circle cx="50" cy="50" r="10" fill="#ffd0a8"/>',
  },
  {
    key: 'odile',
    name: 'Odile',
    title: 'the Lockkeeper',
    temper: 'Patient',
    tagline: 'Walls up, drags your hits down, mends.',
    life: 42,
    color: '#4fb0ff',
    weights: { damage: 0.9, block: 1.0, heal: 0.9, burn: 0.6, weaken: 1.0, thorns: 0.7, lens: 0.5 },
    deck: [
      'seawall', 'seawall', 'breakwater', 'breakwater', 'undertow', 'undertow', 'fog-bank',
      'ebb-strike', 'ebb-strike', 'tidal-surge', 'tidal-surge', 'starlight-mend', 'glimmer', 'comet-fall', 'comet-fall',
    ],
    crest: '<circle cx="50" cy="50" r="44" fill="#0e2b4a"/><rect x="28" y="24" width="44" height="52" rx="6" fill="none" stroke="#4fb0ff" stroke-width="7"/><path d="M28 50h44M50 24v52" stroke="#4fb0ff" stroke-width="5"/><circle cx="50" cy="50" r="9" fill="#c4e4ff"/>',
  },
  {
    key: 'vesk',
    name: 'Vesk',
    title: 'the Ash Abbess',
    temper: 'Scorching',
    tagline: 'Sets you burning, then lenses one huge blow.',
    life: 48,
    color: '#ffc23a',
    weights: { damage: 1.1, block: 0.6, heal: 0.7, burn: 1.4, weaken: 0.6, thorns: 0.6, lens: 1.0 },
    deck: [
      'kindled-tar', 'kindled-tar', 'smoulder-net', 'smoulder-net', 'north-lens', 'north-lens', 'furnace-heart',
      'harbor-blaze', 'harbor-blaze', 'wick-lash', 'glimmer', 'pyre-gull', 'breakwater', 'seawall',
    ],
    crest: '<circle cx="50" cy="50" r="44" fill="#3a2a06"/><path d="M50 12c9 18 26 26 26 46a26 26 0 0 1-52 0c0-12 8-19 12-29 3 9 7 12 11 13 0-11-2-19 3-30Z" fill="#ffc23a"/><circle cx="50" cy="62" r="10" fill="#3a2a06"/><circle cx="50" cy="62" r="5" fill="#fff0bf"/>',
  },
];

/** The rival's crest as inline SVG. */
export function crestSvg(opponent, size) {
  return `<svg class="crest" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${opponent.crest}<circle cx="50" cy="50" r="44" fill="none" stroke="${opponent.color}" stroke-width="3"/></svg>`;
}
