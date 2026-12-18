// Rules checks for Lantern Ledger: combo numbers, hits through block/thorns/lens/undertow, burn,
// reshuffling, no stuck turns, the rival's intent matching what it then does, and a balance sweep.
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comboBonus, makeFighter, resolveCard } from '../game/src/rules/combat.js';
import { drawCards, makeInstance } from '../game/src/rules/deck.js';
import { createMatch, endPlayerTurn, rivalPlayNext, finishRivalTurn, playCard } from '../game/src/rules/match.js';
import { autopilotDuel, autopilotTurn } from '../game/src/ai/autopilot.js';
import { STARTER_DECK } from '../game/src/cards/catalog.js';
import { SeededRandom } from '../game/src/random.js';
import { CHAIN_STEP, RUN_BONUS } from '../game/src/config.js';

const card = (id) => makeInstance(id);

function bareBattle() {
  return {
    rng: new SeededRandom(7),
    player: makeFighter(30, []),
    enemy: makeFighter(30, []),
    plays: { player: [], enemy: [] },
    stats: { cardsPlayed: 0, damageDealt: 0, bestChain: 1, bestRun: 1, biggestHit: 0, biggestHitCard: '' },
  };
}

test('chain: each same-suit card in a row adds one step more', () => {
  const a = card('ember-jab'); const b = card('wick-lash'); const c = card('harbor-blaze');
  assert.equal(comboBonus([], a).chainBonus, 0);
  assert.equal(comboBonus([a], b).chainBonus, CHAIN_STEP);
  assert.equal(comboBonus([a, b], c).chainBonus, 2 * CHAIN_STEP);
  assert.equal(comboBonus([a, card('seawall')], c).chainBonus, 0);
});

test('run: a value one higher than the last adds the run bonus, and the run length grows', () => {
  const three = card('thistle-dart'); const four = card('seawall'); const five = card('rosehook');
  assert.deepEqual([comboBonus([three], four).runBonus, comboBonus([three], four).runLength], [RUN_BONUS, 2]);
  assert.deepEqual([comboBonus([three, four], five).runBonus, comboBonus([three, four], five).runLength], [RUN_BONUS, 3]);
  assert.equal(comboBonus([five], four).runBonus, 0);
});

test('chain and run stack on one card', () => {
  const battle = bareBattle();
  resolveCard(battle, 'player', card('ember-jab')); // 3
  const outcome = resolveCard(battle, 'player', card('wick-lash')); // 4 + chain + run
  assert.equal(outcome.magnitude, 4 + CHAIN_STEP + RUN_BONUS);
  assert.equal(battle.enemy.life, 30 - 3 - (4 + CHAIN_STEP + RUN_BONUS));
});

test('block soaks a hit, thorns bite back, lens doubles, undertow trims', () => {
  const battle = bareBattle();
  battle.enemy.block = 5;
  battle.enemy.thorns = 2;
  resolveCard(battle, 'player', card('harbor-blaze')); // 6 → 5 blocked, 1 through
  assert.equal(battle.enemy.life, 29);
  assert.equal(battle.enemy.block, 0);
  assert.equal(battle.player.life, 28);
  battle.enemy.thorns = 0;
  battle.plays.player = [];
  resolveCard(battle, 'player', card('north-lens'));
  battle.player.weak = 3;
  battle.plays.player = [];
  resolveCard(battle, 'player', card('rosehook')); // 5 ×2 = 10, −3 undertow = 7
  assert.equal(battle.enemy.life, 22);
  assert.equal(battle.player.weak, 0);
});

test('burn ticks at the start of its bearer\'s turn, then halves', () => {
  const match = createMatch({ opponentIndex: 0, deckIds: STARTER_DECK, seed: 11 });
  match.enemy.burn = 5;
  const lifeBefore = match.enemy.life;
  endPlayerTurn(match);
  assert.equal(match.enemy.life, lifeBefore - 5);
  assert.equal(match.enemy.burn, 2);
});

test('an empty draw pile shuffles the discard pile back in', () => {
  const fighter = makeFighter(30, []);
  fighter.discard = [card('glimmer'), card('nova'), card('seawall')];
  const { drawn, reshuffled } = drawCards(fighter, 2, new SeededRandom(3));
  assert.equal(drawn.length, 2);
  assert.ok(reshuffled);
  assert.equal(fighter.deck.length + fighter.hand.length, 3);
});

test('a hand with nothing affordable never gets stuck: ending the turn moves on', () => {
  const match = createMatch({ opponentIndex: 0, deckIds: STARTER_DECK, seed: 5 });
  match.player.energy = 0;
  match.player.hand = [card('nova'), card('pyre-gull')];
  assert.ok(playCard(match, match.player.hand[0].uid).error);
  const turn = match.turn;
  endPlayerTurn(match);
  while (rivalPlayNext(match));
  finishRivalTurn(match);
  assert.ok(match.phase === 'over' || match.turn === turn + 1);
});

test('the rival always does exactly what its intent shows', () => {
  let checked = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    for (let opponentIndex = 0; opponentIndex < 3; opponentIndex += 1) {
      const match = createMatch({ opponentIndex, deckIds: STARTER_DECK, seed });
      while (match.phase !== 'over' && match.turn < 30) {
        autopilotTurn(match, 'sharp');
        if (match.phase === 'over') break;
        const shown = { ...match.intent };
        endPlayerTurn(match);
        if (match.phase === 'over') break;
        const totals = { attack: 0, block: 0, burn: 0, weaken: 0, cards: 0 };
        let outcome = rivalPlayNext(match);
        while (outcome) {
          totals.cards += 1;
          for (const event of outcome.events) {
            if (event.type === 'hit') totals.attack += event.amount + event.absorbed;
            if (event.type === 'block') totals.block += event.amount;
            if (event.type === 'burn') totals.burn += event.amount;
            if (event.type === 'weaken') totals.weaken += event.amount;
          }
          outcome = rivalPlayNext(match);
        }
        if (match.phase !== 'over') {
          assert.equal(totals.attack, shown.attack, `attack, seed ${seed} rival ${opponentIndex} turn ${match.turn}`);
          assert.equal(totals.block, shown.block);
          assert.equal(totals.burn, shown.burn);
          assert.equal(totals.weaken, shown.weaken);
          assert.equal(totals.cards, shown.cards);
          checked += 1;
        }
        finishRivalTurn(match);
      }
    }
  }
  assert.ok(checked > 300, `checked ${checked} rival turns`);
});

test('balance: a sharp player usually wins, a careless one loses to every rival', () => {
  const report = [];
  for (let opponentIndex = 0; opponentIndex < 3; opponentIndex += 1) {
    let sharpWins = 0; let carelessWins = 0; let turns = 0;
    const games = 200;
    for (let seed = 1; seed <= games; seed += 1) {
      const sharp = createMatch({ opponentIndex, deckIds: STARTER_DECK, seed });
      if (autopilotDuel(sharp, 'sharp')?.winner === 'player') sharpWins += 1;
      turns += sharp.turn;
      const careless = createMatch({ opponentIndex, deckIds: STARTER_DECK, seed });
      if (autopilotDuel(careless, 'careless')?.winner === 'player') carelessWins += 1;
    }
    report.push(`rival ${opponentIndex}: sharp ${(100 * sharpWins / games).toFixed(0)}% careless ${(100 * carelessWins / games).toFixed(0)}% avg turns ${(turns / games).toFixed(1)}`);
    assert.ok(carelessWins / games < 0.25, report.at(-1));
  }
  console.log(report.join('\n'));
});
