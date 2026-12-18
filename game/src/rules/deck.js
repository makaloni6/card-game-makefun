// Piles of card instances: build a shuffled draw pile, draw (reshuffling the discard pile back in
// when the draw pile runs dry), and keep an opening hand from being a dud.
import { cardById } from '../cards/catalog.js';
import { HAND_LIMIT } from '../config.js';

let nextUid = 1;

/** A card instance: the definition's fields plus a unique uid for this copy. */
export function makeInstance(id) {
  const definition = cardById(id);
  nextUid += 1;
  return { ...definition, uid: `c${nextUid}` };
}

/** A shuffled draw pile from a list of card ids. */
export function buildPile(ids, rng) {
  return rng.shuffle(ids.map(makeInstance));
}

/**
 * Draw up to `count` cards from the fighter's draw pile into its hand, never past the hand limit.
 * An empty draw pile takes the shuffled discard pile first. Returns the drawn cards and whether a
 * reshuffle happened.
 */
export function drawCards(fighter, count, rng) {
  const drawn = [];
  let reshuffled = false;
  for (let index = 0; index < count && fighter.hand.length < HAND_LIMIT; index += 1) {
    if (fighter.deck.length === 0) {
      if (fighter.discard.length === 0) break;
      fighter.deck = rng.shuffle(fighter.discard);
      fighter.discard = [];
      reshuffled = true;
    }
    const top = fighter.deck.pop();
    fighter.hand.push(top);
    drawn.push(top);
  }
  return { drawn, reshuffled };
}

/** Draw until the hand holds `size` cards. */
export function refillHand(fighter, size, rng) {
  return drawCards(fighter, Math.max(0, size - fighter.hand.length), rng);
}

/**
 * True when an opening hand gives a real first turn: at least two cards that cost no more than
 * the lanterns lit on turn 1, and at least one of them a strike.
 */
export function isPlayableOpening(hand, lanterns) {
  const affordable = hand.filter((entry) => entry.cost <= lanterns);
  return affordable.length >= 2 && affordable.some((entry) => entry.kind === 'strike');
}

/**
 * Deal an opening hand, reshuffling (up to a few times) when it would be a dud, so no match
 * opens with nothing worth playing.
 */
export function dealOpeningHand(fighter, size, lanterns, rng) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    refillHand(fighter, size, rng);
    if (isPlayableOpening(fighter.hand, lanterns)) return attempt;
    fighter.deck.push(...fighter.hand);
    fighter.hand = [];
    rng.shuffle(fighter.deck);
  }
  refillHand(fighter, size, rng);
  return 6;
}
