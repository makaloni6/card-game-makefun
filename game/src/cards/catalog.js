// The 32 cards of the harbor deck. A card has a suit (colour + shape), a lantern cost (0–4), a
// value (1–9, the number in its corner and the size of its effect) and a kind (what it does).
// Same suit in a row chains; a value one higher than the last card runs.

const card = (id, name, suit, kind, cost, value) => ({ id, name, suit, kind, cost, value });

export const CATALOG = [
  // Ember — fire drops: strikes and burn.
  card('cinder-flick', 'Cinder Flick', 'ember', 'strike', 0, 2),
  card('ember-jab', 'Ember Jab', 'ember', 'strike', 1, 3),
  card('wick-lash', 'Wick Lash', 'ember', 'strike', 1, 4),
  card('harbor-blaze', 'Harbor Blaze', 'ember', 'strike', 2, 6),
  card('furnace-heart', 'Furnace Heart', 'ember', 'strike', 3, 8),
  card('pyre-gull', 'Pyre Gull', 'ember', 'strike', 4, 9),
  card('kindled-tar', 'Kindled Tar', 'ember', 'burn', 1, 3),
  card('smoulder-net', 'Smoulder Net', 'ember', 'burn', 2, 5),
  // Tide — waves: block and undertow (weaken the next attack).
  card('spray-shield', 'Spray Shield', 'tide', 'guard', 0, 2),
  card('seawall', 'Seawall', 'tide', 'guard', 1, 4),
  card('breakwater', 'Breakwater', 'tide', 'guard', 2, 6),
  card('riptide-ward', 'Riptide Ward', 'tide', 'guard', 3, 8),
  card('undertow', 'Undertow', 'tide', 'weaken', 1, 4),
  card('fog-bank', 'Fog Bank', 'tide', 'weaken', 2, 7),
  card('ebb-strike', 'Ebb Strike', 'tide', 'strike', 1, 3),
  card('tidal-surge', 'Tidal Surge', 'tide', 'strike', 3, 7),
  // Thorn — briars: sharp hits and thorns that strike back.
  card('bramble-poke', 'Bramble Poke', 'thorn', 'strike', 0, 1),
  card('thistle-dart', 'Thistle Dart', 'thorn', 'strike', 1, 3),
  card('rosehook', 'Rosehook', 'thorn', 'strike', 2, 5),
  card('ironbriar', 'Ironbriar', 'thorn', 'strike', 2, 6),
  card('bloodroot', 'Bloodroot', 'thorn', 'strike', 3, 7),
  card('briar-wall', 'Briar Wall', 'thorn', 'thorns', 1, 3),
  card('hedge-maze', 'Hedge Maze', 'thorn', 'thorns', 2, 5),
  card('wild-hedge', 'Wild Hedge', 'thorn', 'guard', 1, 4),
  // Star — harbor lights: healing, lenses that double a hit, sparks that light a lantern.
  card('glimmer', 'Glimmer', 'star', 'mend', 0, 2),
  card('starlight-mend', 'Starlight Mend', 'star', 'mend', 1, 4),
  card('constellation', 'Constellation', 'star', 'mend', 2, 7),
  card('lantern-spark', 'Lantern Spark', 'star', 'kindle', 0, 1),
  card('north-lens', 'North Lens', 'star', 'lens', 1, 2),
  card('comet-fall', 'Comet Fall', 'star', 'strike', 2, 5),
  card('wishing-light', 'Wishing Light', 'star', 'kindle', 1, 3),
  card('nova', 'Nova', 'star', 'strike', 4, 9),
];

const BY_ID = new Map(CATALOG.map((entry) => [entry.id, entry]));

/** The card definition for an id; throws on an unknown id so a typo never passes silently. */
export function cardById(id) {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`unknown card ${id}`);
  return found;
}

/** The deck every new ledger starts with: a little of every suit. */
export const STARTER_DECK = [
  'cinder-flick', 'ember-jab', 'wick-lash', 'harbor-blaze', 'kindled-tar',
  'spray-shield', 'seawall', 'undertow', 'ebb-strike',
  'thistle-dart', 'rosehook', 'briar-wall',
  'glimmer', 'starlight-mend', 'north-lens', 'comet-fall',
];

/** The short rules line printed on a card face. */
export function cardRulesText(definition) {
  switch (definition.kind) {
    case 'strike': return `Deal ${definition.value}`;
    case 'guard': return `Block ${definition.value}`;
    case 'burn': return `Burn ${definition.value}`;
    case 'weaken': return `Foe's hits −${definition.value}`;
    case 'thorns': return `Thorns ${definition.value}`;
    case 'mend': return `Heal ${definition.value}`;
    case 'lens': return 'Next hit ×2';
    case 'kindle': return '+1 lantern, draw 1';
    default: return '';
  }
}
