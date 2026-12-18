// The reward after a won duel: three cards from three different suits, leaning toward the
// stronger ones, of which the player keeps one.
import { CATALOG } from '../cards/catalog.js';
import { SUIT_ORDER } from '../cards/suits.js';
import { makeInstance } from './deck.js';

/** Three reward card instances, one each from three different suits. */
export function pickRewards(rng) {
  const suits = rng.shuffle([...SUIT_ORDER]).slice(0, 3);
  return suits.map((suit) => {
    const pool = CATALOG.filter((entry) => entry.suit === suit && entry.value >= 4);
    return makeInstance(pool[rng.int(pool.length)].id);
  });
}
