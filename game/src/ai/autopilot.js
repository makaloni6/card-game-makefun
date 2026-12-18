// A stand-in player for the screenshot scenes and the balance tests: it reads the rival's intent
// and picks plays one at a time. 'sharp' plays well (guards against big intents, builds chains and
// runs); 'careless' plays only its cheapest card and never guards, the way a hurried player loses.
import { forecastCard } from '../rules/combat.js';
import { endPlayerTurn, playCard, runRivalTurn, whyUnplayable } from '../rules/match.js';

/** How much the sharp pilot likes playing `entry` now. */
function judgePlay(match, entry) {
  const forecast = forecastCard(match, 'player', entry);
  const incoming = Math.max(0, (match.intent?.attack ?? 0) - match.player.block);
  let score = 0;
  for (const event of forecast.events) {
    if (event.type === 'hit') score += event.amount + event.absorbed * 0.4;
    if (event.type === 'block') score += Math.min(event.amount, incoming) * 1.1;
    if (event.type === 'burn') score += event.amount * 0.9;
    if (event.type === 'weaken') score += Math.min(event.amount, incoming) * 1.0;
    if (event.type === 'heal') score += event.amount * 0.7;
    if (event.type === 'thorns-up') score += event.amount * Math.max(1, match.intent?.hits ?? 0) * 0.6;
    if (event.type === 'thorns' && event.target === 'player') score -= event.amount;
    if (event.type === 'lens') score += match.player.hand.some((other) => other !== entry && other.kind === 'strike' && other.cost <= match.player.energy - entry.cost) ? 4 : -1;
    if (event.type === 'kindle') score += 2.5;
  }
  if (forecast.after.enemy <= 0) score += 1000;
  if (forecast.after.player <= 0) score -= 1000;
  return score - entry.cost * 0.35;
}

/** The card the pilot would play next, or null to end the turn. */
export function chooseAutopilotPlay(match, style = 'sharp') {
  const playable = match.player.hand.filter((entry) => !whyUnplayable(match, entry));
  if (playable.length === 0) return null;
  if (style === 'careless') {
    if (match.plays.player.length > 0) return null;
    const strikes = playable.filter((entry) => entry.kind === 'strike');
    const pool = strikes.length ? strikes : playable;
    return pool.reduce((low, entry) => (entry.cost < low.cost ? entry : low));
  }
  let best = null;
  let bestScore = 0;
  for (const entry of playable) {
    const score = judgePlay(match, entry);
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return best;
}

/** Play the pilot's whole turn (not the rival's). Returns the outcomes. */
export function autopilotTurn(match, style = 'sharp', limit = 8) {
  const outcomes = [];
  for (let step = 0; step < limit && match.phase === 'player'; step += 1) {
    const choice = chooseAutopilotPlay(match, style);
    if (!choice) break;
    outcomes.push(playCard(match, choice.uid));
  }
  return outcomes;
}

/** Play a duel through to its end (or `maxTurns`) with the pilot on the player's side. */
export function autopilotDuel(match, style = 'sharp', maxTurns = 40) {
  while (match.phase !== 'over' && match.turn <= maxTurns) {
    autopilotTurn(match, style);
    if (match.phase === 'over') break;
    endPlayerTurn(match);
    runRivalTurn(match);
  }
  return match.result;
}
