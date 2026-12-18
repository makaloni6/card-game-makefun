// One duel from first deal to last blow: turn order, lanterns, burn ticking, the player's plays,
// the rival's planned turn played card by card, the log and the result. Pure state, no DOM.
import { DIFFICULTIES, HAND_SIZE, BURN_DECAY, lanternsForTurn } from '../config.js';
import { SeededRandom } from '../random.js';
import { buildPile, dealOpeningHand, refillHand } from './deck.js';
import { makeFighter, resolveCard } from './combat.js';
import { describeIntent, planRivalTurn, plannedCards } from '../ai/intent.js';
import { OPPONENTS } from '../ai/opponents.js';
import { cardRulesText } from '../cards/catalog.js';

/** Start a duel against the rival at `opponentIndex` with the player's deck (card ids). */
export function createMatch({ opponentIndex, deckIds, difficultyKey = 'standard', seed = 1 }) {
  const rng = new SeededRandom(seed);
  const difficulty = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.standard;
  const opponent = OPPONENTS[opponentIndex];
  const match = {
    seed,
    rng,
    difficulty,
    difficultyKey,
    opponentIndex,
    opponent,
    turn: 0,
    phase: 'player',
    player: makeFighter(difficulty.playerLife, buildPile(deckIds, rng)),
    enemy: makeFighter(opponent.life + difficulty.enemyLifeBonus, buildPile(opponent.deck, rng)),
    plays: { player: [], enemy: [] },
    lastRivalPlays: [],
    rivalQueue: [],
    enemyEnergyNext: 0,
    intent: null,
    log: [],
    result: null,
    stats: { cardsPlayed: 0, damageDealt: 0, bestChain: 1, bestRun: 1, biggestHit: 0, biggestHitCard: '', damageTaken: 0 },
  };
  match.enemy.plan = [];
  dealOpeningHand(match.player, HAND_SIZE, lanternsForTurn(1), rng);
  refillHand(match.enemy, HAND_SIZE, rng);
  addLog(match, `The lanterns are lit. ${opponent.name} ${opponent.title} takes the far side.`, 'info');
  startPlayerTurn(match);
  return match;
}

/** Add a line to the duel's log (newest last). */
export function addLog(match, text, tone = 'info') {
  match.log.push({ text, tone, turn: match.turn });
  if (match.log.length > 40) match.log.shift();
}

/** End the duel if either side has fallen. Returns true when it is over. */
export function checkOutcome(match, cause) {
  if (match.result) return true;
  if (match.enemy.life <= 0) {
    match.result = { winner: 'player', cause, turn: match.turn };
  } else if (match.player.life <= 0) {
    match.result = { winner: 'enemy', cause, turn: match.turn };
  } else return false;
  match.phase = 'over';
  match.stats.lifeLeft = match.player.life;
  match.stats.rivalLifeLeft = match.enemy.life;
  return true;
}

/** Burn deals its stacks to its bearer, then fades. Returns the damage dealt. */
function tickBurn(match, side) {
  const fighter = match[side];
  if (fighter.burn <= 0) return 0;
  const damage = fighter.burn;
  fighter.life = Math.max(0, fighter.life - damage);
  fighter.burn = Math.floor(fighter.burn * BURN_DECAY);
  const who = side === 'player' ? 'You burn' : `${match.opponent.name} burns`;
  addLog(match, `${who} for ${damage}.`, side === 'player' ? 'bad' : 'good');
  if (side === 'player') match.stats.damageTaken += damage;
  return damage;
}

/** Begin the player's turn: spend old block, tick burn, light lanterns, draw, and let the rival plan (its intent). */
export function startPlayerTurn(match) {
  match.turn += 1;
  const player = match.player;
  player.block = 0;
  player.thorns = 0;
  match.plays.player = [];
  const burned = tickBurn(match, 'player');
  if (burned > 0 && checkOutcome(match, 'Burn')) return;
  player.energy = lanternsForTurn(match.turn);
  player.maxEnergy = player.energy;
  if (match.turn > 1) {
    const { reshuffled } = refillHand(player, HAND_SIZE, match.rng);
    if (reshuffled) addLog(match, 'Your discard pile is shuffled back into your deck.', 'info');
  }
  match.enemyEnergyNext = lanternsForTurn(match.turn, match.difficulty.enemyEnergyBonus);
  planRivalTurn(match);
  match.intent = describeIntent(match);
  match.phase = 'player';
}

/** Why the player cannot play a card right now, or null when they can. */
export function whyUnplayable(match, cardInstance) {
  if (match.phase !== 'player') return 'Not your turn';
  if (cardInstance.cost > match.player.energy) return `Needs ${cardInstance.cost} lanterns`;
  return null;
}

/** Describe an outcome in one log line. */
function describeOutcome(match, outcome) {
  const who = outcome.actor === 'player' ? 'You' : match.opponent.name;
  const bits = [];
  if (outcome.chainBonus) bits.push(`chain ×${outcome.chainLength} +${outcome.chainBonus}`);
  if (outcome.runBonus) bits.push(`run ×${outcome.runLength} +${outcome.runBonus}`);
  const combo = bits.length ? ` (${bits.join(', ')})` : '';
  let effect = cardRulesText({ kind: outcome.card.kind, value: outcome.magnitude });
  const hit = outcome.events.find((event) => event.type === 'hit');
  if (hit) {
    effect = `hit for ${hit.amount}`;
    if (hit.absorbed) effect += `, ${hit.absorbed} blocked`;
    if (hit.doubled) effect += ', lensed ×2';
  }
  return `${who}: ${outcome.card.name} — ${effect}${combo}.`;
}

/** Play the card with `uid` from the player's hand. Returns the outcome, or { error } when it cannot be played. */
export function playCard(match, uid) {
  const player = match.player;
  const index = player.hand.findIndex((entry) => entry.uid === uid);
  if (index < 0) return { error: 'No such card' };
  const chosen = player.hand[index];
  const reason = whyUnplayable(match, chosen);
  if (reason) return { error: reason };
  player.energy -= chosen.cost;
  player.hand.splice(index, 1);
  const outcome = resolveCard(match, 'player', chosen);
  player.discard.push(chosen);
  addLog(match, describeOutcome(match, outcome), 'good');
  const thornHit = outcome.events.find((event) => event.type === 'thorns' && event.target === 'player');
  if (thornHit) match.stats.damageTaken += thornHit.amount;
  if (!checkOutcome(match, chosen.name)) match.intent = describeIntent(match);
  return outcome;
}

/** End the player's turn: undertow and lens on the player fade, and the rival's turn begins. */
export function endPlayerTurn(match) {
  if (match.phase !== 'player') return false;
  match.player.weak = 0;
  match.player.lens = 0;
  beginRivalTurn(match);
  return true;
}

/** The rival's turn opens: its block, thorns and lens are spent, its burn ticks, its lanterns light and its plan queues up. */
export function beginRivalTurn(match) {
  match.phase = 'rival';
  const enemy = match.enemy;
  enemy.block = 0;
  enemy.thorns = 0;
  enemy.lens = 0;
  match.plays.enemy = [];
  const burned = tickBurn(match, 'enemy');
  if (burned > 0 && checkOutcome(match, 'Burn')) return;
  enemy.energy = match.enemyEnergyNext;
  match.rivalQueue = plannedCards(match);
  match.lastRivalPlays = [];
}

/** The rival plays the next card of its plan. Returns the outcome, or null when its plan is done. */
export function rivalPlayNext(match) {
  if (match.phase !== 'rival' || match.rivalQueue.length === 0) return null;
  const enemy = match.enemy;
  const next = match.rivalQueue.shift();
  const index = enemy.hand.findIndex((entry) => entry.uid === next.uid);
  enemy.hand.splice(index, 1);
  enemy.energy -= next.cost;
  const lifeBefore = match.player.life;
  const outcome = resolveCard(match, 'enemy', next);
  enemy.discard.push(next);
  match.lastRivalPlays.push(next);
  match.stats.damageTaken += lifeBefore - match.player.life;
  addLog(match, describeOutcome(match, outcome), 'bad');
  checkOutcome(match, `${match.opponent.name}'s ${next.name}`);
  return outcome;
}

/** The rival's turn closes: its undertow and lens fade, it draws back up, and the player's next turn begins. */
export function finishRivalTurn(match) {
  if (match.phase !== 'rival') return;
  match.enemy.weak = 0;
  match.enemy.lens = 0;
  match.enemy.plan = [];
  refillHand(match.enemy, HAND_SIZE, match.rng);
  startPlayerTurn(match);
}

/** The whole rival turn at once (tests and screenshot scenes; the table plays it step by step). */
export function runRivalTurn(match) {
  const outcomes = [];
  if (match.phase === 'rival') {
    let outcome = rivalPlayNext(match);
    while (outcome) {
      outcomes.push(outcome);
      outcome = rivalPlayNext(match);
    }
    finishRivalTurn(match);
  }
  return outcomes;
}
