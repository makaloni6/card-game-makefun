// The screenshot scenes behind ?shot=table|title|victory|defeat. Each plays the real rules forward
// from a fixed seed with the autopilot standing in for the player, so every frame is a position
// the game really reaches, and the same seed always gives the same frame.
import { createMatch } from '../rules/match.js';
import { endPlayerTurn, runRivalTurn } from '../rules/match.js';
import { autopilotDuel, autopilotTurn, chooseAutopilotPlay } from '../ai/autopilot.js';
import { comboBonus, forecastCard } from '../rules/combat.js';
import { STARTER_DECK } from '../cards/catalog.js';

export const SCENE_SEEDS = { table: 23, tablePlays: 2, victory: 29, defeat: 26 };

/** The deck the player holds after beating Marro and taking a reward. */
export const SECOND_RIVAL_DECK = [...STARTER_DECK, 'furnace-heart'];

/**
 * Mid-duel against Odile: a few full turns played, then two plays into this turn, with the
 * pilot's next card selected so its preview shows. Returns the match, the selected uid and the
 * last outcome (for its damage number).
 */
export function buildTableScene(seed = SCENE_SEEDS.table, { turns = 2, plays = SCENE_SEEDS.tablePlays } = {}) {
  const match = createMatch({ opponentIndex: 1, deckIds: SECOND_RIVAL_DECK, seed });
  for (let turn = 0; turn < turns && match.phase === 'player'; turn += 1) {
    autopilotTurn(match, 'sharp');
    if (match.phase !== 'player') break;
    endPlayerTurn(match);
    runRivalTurn(match);
  }
  let lastOutcome = null;
  for (let step = 0; step < plays && match.phase === 'player'; step += 1) {
    const choice = chooseAutopilotPlay(match, 'sharp');
    if (!choice) break;
    lastOutcome = autopilotTurn(match, 'sharp', 1)[0] ?? null;
  }
  const next = match.phase === 'player' ? chooseAutopilotPlay(match, 'sharp') : null;
  return { match, selectedUid: next?.uid ?? null, lastOutcome };
}

/** How good a table scene looks for the cover: a chain or run on the felt, a selected card that extends it, both sides hurt but alive. */
export function rateTableScene(scene) {
  const { match, selectedUid } = scene;
  if (match.phase !== 'player' || !selectedUid) return -1;
  const selected = match.player.hand.find((entry) => entry.uid === selectedUid);
  const combo = comboBonus(match.plays.player, selected);
  const forecast = forecastCard(match, 'player', selected);
  let score = 0;
  score += forecast.dealt > 0 ? 4 : -4;
  score += match.player.hand.length >= 4 ? 2 : 0;
  score += match.plays.player.length >= 1 ? 2 : 0;
  score += combo.chainBonus > 0 ? 3 : 0;
  score += combo.runBonus > 0 ? 3 : 0;
  score += selected.kind === 'strike' ? 2 : 0;
  score += match.intent.attack > 0 ? 2 : 0;
  score += match.intent.block > 0 || match.intent.weaken > 0 ? 1 : 0;
  score += match.enemy.life < match.enemy.maxLife * 0.8 && match.enemy.life > 8 ? 2 : 0;
  score += match.player.life < match.player.maxLife && match.player.life > 12 ? 1 : 0;
  score += match.player.hand.length >= 3 ? 1 : 0;
  return score;
}

/** A won duel against Marro (the sharp pilot plays it through). */
export function buildVictoryScene(seed = SCENE_SEEDS.victory) {
  const match = createMatch({ opponentIndex: 0, deckIds: STARTER_DECK, seed });
  autopilotDuel(match, 'sharp');
  return { match };
}

/** A close duel against Vesk that the sharp pilot still loses (her lens and burn catch it out). */
export function buildDefeatScene(seed = SCENE_SEEDS.defeat, style = 'sharp') {
  const match = createMatch({ opponentIndex: 2, deckIds: SECOND_RIVAL_DECK, seed });
  autopilotDuel(match, style);
  return { match };
}

/** How well an ending shows a real fight: a few turns long, close at the end, combos used. */
export function rateEnding(match, wanted) {
  if (match.result?.winner !== wanted) return -1;
  const margin = wanted === 'player' ? match.player.life : match.enemy.life;
  return Math.min(match.turn, 6) * 2 + match.stats.bestChain * 2 + match.stats.bestRun * 2 - margin * 0.5;
}
