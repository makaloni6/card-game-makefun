// How one card resolves: its chain and run bonuses, then its effect on the two fighters (hits
// through block, thorns biting back, burn, undertow, healing, lenses and sparks). The same code
// resolves the player's cards, the opponent's cards and the previews of both.
import { CHAIN_STEP, RUN_BONUS } from '../config.js';
import { drawCards } from './deck.js';

/** The other side of the table. */
export const opponentOf = (side) => (side === 'player' ? 'enemy' : 'player');

/**
 * The combo a card would make after the cards already played this turn: how long a same-suit
 * chain it extends and the bonus that gives, and how long an ascending run (each value one more
 * than the last) it extends and the bonus that gives.
 */
export function comboBonus(previous, next) {
  let chainLength = 1;
  for (let index = previous.length - 1; index >= 0 && previous[index].suit === next.suit; index -= 1) chainLength += 1;
  let runLength = 1;
  let expected = next.value - 1;
  for (let index = previous.length - 1; index >= 0 && previous[index].value === expected; index -= 1) {
    runLength += 1;
    expected -= 1;
  }
  return {
    chainLength,
    chainBonus: (chainLength - 1) * CHAIN_STEP,
    runLength,
    runBonus: runLength > 1 ? RUN_BONUS : 0,
  };
}

/** A fresh fighter record. */
export function makeFighter(life, deck) {
  return { life, maxLife: life, block: 0, burn: 0, weak: 0, thorns: 0, lens: 0, energy: 0, deck, hand: [], discard: [] };
}

/** A copy of a fighter deep enough for a preview to change it freely. */
export function cloneFighter(fighter) {
  return { ...fighter, deck: [...fighter.deck], hand: [...fighter.hand], discard: [...fighter.discard] };
}

/** A copy of the parts of a match a card can change. */
export function cloneBattle(match) {
  return {
    ...match,
    player: cloneFighter(match.player),
    enemy: cloneFighter(match.enemy),
    plays: { player: [...match.plays.player], enemy: [...match.plays.enemy] },
    stats: { ...match.stats },
  };
}

/** Deal a hit of `amount` from one fighter to the other: lens doubles it, undertow trims it, block soaks it, thorns bite back. */
function applyHit(match, actorKey, amount, events) {
  const actor = match[actorKey];
  const targetKey = opponentOf(actorKey);
  const target = match[targetKey];
  let damage = amount;
  let doubled = false;
  if (actor.lens > 0) {
    damage *= 2;
    actor.lens = 0;
    doubled = true;
  }
  let trimmed = 0;
  if (actor.weak > 0) {
    trimmed = Math.min(actor.weak, damage);
    damage -= trimmed;
    actor.weak -= trimmed;
  }
  const absorbed = Math.min(target.block, damage);
  target.block -= absorbed;
  const hurt = damage - absorbed;
  target.life = Math.max(0, target.life - hurt);
  events.push({ type: 'hit', target: targetKey, amount: hurt, absorbed, doubled, trimmed });
  if (target.thorns > 0) {
    actor.life = Math.max(0, actor.life - target.thorns);
    events.push({ type: 'thorns', target: actorKey, amount: target.thorns });
  }
  return hurt;
}

/**
 * Resolve one card for `actorKey` on the match: add its combo bonus, apply its effect, record it
 * as played this turn. With `simulate` set, a spark draws nothing (a preview never peeks at the
 * deck). Returns what happened, for the log, the effects layer and the previews.
 */
export function resolveCard(match, actorKey, cardInstance, { simulate = false } = {}) {
  const actor = match[actorKey];
  const targetKey = opponentOf(actorKey);
  const target = match[targetKey];
  const combo = comboBonus(match.plays[actorKey], cardInstance);
  const magnitude = cardInstance.value + combo.chainBonus + combo.runBonus;
  const events = [];
  let dealt = 0;
  switch (cardInstance.kind) {
    case 'strike':
      dealt = applyHit(match, actorKey, magnitude, events);
      break;
    case 'guard':
      actor.block += magnitude;
      events.push({ type: 'block', target: actorKey, amount: magnitude });
      break;
    case 'burn':
      target.burn += magnitude;
      events.push({ type: 'burn', target: targetKey, amount: magnitude });
      break;
    case 'weaken':
      target.weak += magnitude;
      events.push({ type: 'weaken', target: targetKey, amount: magnitude });
      break;
    case 'thorns':
      actor.thorns += magnitude;
      events.push({ type: 'thorns-up', target: actorKey, amount: magnitude });
      break;
    case 'mend': {
      const healed = Math.min(magnitude, actor.maxLife - actor.life);
      actor.life += healed;
      events.push({ type: 'heal', target: actorKey, amount: healed });
      break;
    }
    case 'lens':
      actor.lens = 1;
      events.push({ type: 'lens', target: actorKey, amount: 2 });
      break;
    case 'kindle': {
      actor.energy += 1;
      const drawn = simulate ? [] : drawCards(actor, 1, match.rng).drawn;
      events.push({ type: 'kindle', target: actorKey, amount: 1, drawn: drawn.length });
      break;
    }
    default:
      break;
  }
  match.plays[actorKey].push(cardInstance);
  if (match.stats && actorKey === 'player') {
    match.stats.cardsPlayed += 1;
    match.stats.damageDealt += dealt;
    match.stats.bestChain = Math.max(match.stats.bestChain, combo.chainLength);
    match.stats.bestRun = Math.max(match.stats.bestRun, combo.runLength);
    if (dealt > match.stats.biggestHit) {
      match.stats.biggestHit = dealt;
      match.stats.biggestHitCard = cardInstance.name;
    }
  }
  return { card: cardInstance, actor: actorKey, target: targetKey, magnitude, dealt, ...combo, events, targetLife: target.life, actorLife: actor.life };
}

/**
 * What playing a card would do, without doing it: the same resolution on a copy of the match.
 * Used for the player's preview before a card is committed.
 */
export function forecastCard(match, actorKey, cardInstance) {
  const copy = cloneBattle(match);
  const before = { enemy: copy.enemy.life, player: copy.player.life };
  const outcome = resolveCard(copy, actorKey, cardInstance, { simulate: true });
  return { ...outcome, before, after: { enemy: copy.enemy.life, player: copy.player.life }, state: copy };
}
