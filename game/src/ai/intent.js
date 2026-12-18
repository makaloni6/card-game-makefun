// How a rival plans its next turn and how that plan is shown. At the start of the player's turn
// the rival picks the exact cards (and their order) it will play, scored by its temper; the table
// shows the sum of that plan as its intent, and on its turn it plays exactly that plan.
import { cloneBattle, resolveCard } from '../rules/combat.js';

/** Every ordered selection of cards from `hand` whose total cost fits `energy` (at most 5 cards). */
export function affordableSequences(hand, energy) {
  const sequences = [[]];
  const used = new Array(hand.length).fill(false);
  const walk = (sequence, spent) => {
    for (let index = 0; index < hand.length; index += 1) {
      if (used[index] || spent + hand[index].cost > energy || hand[index].kind === 'kindle') continue;
      used[index] = true;
      const next = [...sequence, hand[index]];
      sequences.push(next);
      if (next.length < 5) walk(next, spent + hand[index].cost);
      used[index] = false;
    }
  };
  walk([], 0);
  return sequences;
}

/** Set the rival up as it will stand when its turn begins: block, thorns and lens spent, nothing played yet. */
function rivalTurnStart(battle) {
  battle.enemy.block = 0;
  battle.enemy.thorns = 0;
  battle.enemy.lens = 0;
  battle.plays.enemy = [];
}

/** Play a sequence for the rival on a copy of the match and total up what it did. */
export function simulateSequence(match, sequence, { neutralTarget = false } = {}) {
  const battle = cloneBattle(match);
  rivalTurnStart(battle);
  if (neutralTarget) {
    battle.player.block = 0;
    battle.player.thorns = 0;
    battle.player.life = 999;
  }
  const lifeBefore = battle.player.life;
  const totals = { attack: 0, hits: 0, block: 0, heal: 0, burn: 0, weaken: 0, thorns: 0, lens: 0, chain: 1, run: 1 };
  for (const entry of sequence) {
    const outcome = resolveCard(battle, 'enemy', entry, { simulate: true });
    totals.chain = Math.max(totals.chain, outcome.chainLength);
    totals.run = Math.max(totals.run, outcome.runLength);
    for (const event of outcome.events) {
      if (event.type === 'hit') {
        totals.attack += event.amount + event.absorbed;
        totals.hits += 1;
      } else if (event.type === 'block') totals.block += event.amount;
      else if (event.type === 'heal') totals.heal += event.amount;
      else if (event.type === 'burn') totals.burn += event.amount;
      else if (event.type === 'weaken') totals.weaken += event.amount;
      else if (event.type === 'thorns-up') totals.thorns += event.amount;
      else if (event.type === 'lens') totals.lens += 1;
    }
  }
  totals.lethal = !neutralTarget && battle.player.life <= 0 && lifeBefore > 0;
  totals.enemyLifeAfter = battle.enemy.life;
  return totals;
}

/** How much the rival's temper likes a simulated turn. */
export function scoreTurn(totals, weights, match) {
  const missing = match.enemy.maxLife - match.enemy.life;
  let score = totals.attack * weights.damage
    + totals.block * weights.block
    + Math.min(totals.heal, missing) * weights.heal
    + totals.burn * weights.burn
    + totals.weaken * weights.weaken
    + totals.thorns * weights.thorns
    + totals.lens * weights.lens;
  if (totals.lethal) score += 1000;
  if (totals.enemyLifeAfter <= 0) score -= 1000;
  return score;
}

/**
 * Choose the rival's plan for its coming turn: the best-scoring affordable sequence, with a little
 * seeded noise at the easier difficulties. Stores the plan (card uids, in order) on the rival.
 */
export function planRivalTurn(match) {
  const { enemy, opponent, difficulty, rng } = match;
  const energy = match.enemyEnergyNext;
  let best = [];
  let bestScore = -Infinity;
  for (const sequence of affordableSequences(enemy.hand, energy)) {
    const totals = simulateSequence(match, sequence);
    const score = scoreTurn(totals, opponent.weights, match) + difficulty.jitter * rng.next() - sequence.length * 0.01;
    if (score > bestScore) {
      bestScore = score;
      best = sequence;
    }
  }
  enemy.plan = best.map((entry) => entry.uid);
  return best;
}

/** The cards of the rival's plan, in order. */
export function plannedCards(match) {
  const plan = match.enemy.plan ?? [];
  return plan.map((uid) => match.enemy.hand.find((entry) => entry.uid === uid)).filter(Boolean);
}

/**
 * The intent shown above the rival: the totals of its plan against an unguarded player, so the
 * number is what will land before your block (undertow already counted).
 */
export function describeIntent(match) {
  const cards = plannedCards(match);
  const totals = simulateSequence(match, cards, { neutralTarget: true });
  return { ...totals, cards: cards.length, suits: cards.map((entry) => entry.suit) };
}
