// The two endings of a duel. Victory: warm gold, the duel's numbers, three reward cards to add
// to your deck and the way on to the next rival. Defeat: cold blue, where it fell apart, a tip
// for the rematch and the retry button.
import { OPPONENTS, crestSvg } from '../ai/opponents.js';
import { cardBack, cardFace } from './card-view.js';
import { cardById } from '../cards/catalog.js';
import { effectIcon } from '../cards/effect-icons.js';

/** One labelled number in the result breakdown. */
function stat(label, value, icon = '') {
  return `<div class="stat">${icon}<b>${value}</b><span>${label}</span></div>`;
}

/** A line of advice for the rematch, from how the duel was lost. */
function rematchTip(match) {
  const key = match.opponent.key;
  if (match.result.cause === 'Burn') return 'Burn ignores block: end duels sooner, or heal ahead of the tick.';
  if (key === 'marro') return 'Marro hits hard but barely guards: block when his intent is big, then chain fire back.';
  if (key === 'odile') return 'Odile walls up: strike in chains and runs so one hit breaks her block.';
  return 'Vesk lenses one huge blow: when her intent spikes, stack Tide block that turn.';
}

/** The deck that won the ladder, as a row of small cards sorted by suit and value. */
function finalDeck(deckIds) {
  const order = { ember: 0, tide: 1, thorn: 2, star: 3 };
  return deckIds.map((id, index) => ({ ...cardById(id), uid: `deck-${index}` }))
    .sort((a, b) => order[a.suit] - order[b.suit] || a.value - b.value)
    .map((entry, index) => cardFace(entry, { size: 'mini', classes: 'flip-in', style: `--delay:${(index * 0.04).toFixed(2)}s` }))
    .join('');
}

/** Draw the victory or defeat screen into `root`. */
export function renderResult(root, { match, rewards = [], chosenReward = null, isFinal = false, deckIds = [] }) {
  const won = match.result.winner === 'player';
  const opponent = match.opponent;
  const stats = match.stats;
  const breakdown = [
    stat('turns', match.result.turn, effectIcon('kindle', 22, '#ffe27a')),
    stat('your life left', match.player.life, effectIcon('life', 22, '#ff5a6e')),
    stat(won ? 'rival life left' : `${opponent.name}'s life left`, `${match.enemy.life}<small>/${match.enemy.maxLife}</small>`, crestSvg(opponent, 22)),
    stat('damage dealt', stats.damageDealt, effectIcon('strike', 22, '#ff8a6b')),
    stat('best chain', `×${stats.bestChain}`, effectIcon('burn', 22, '#ffb347')),
    stat('biggest hit', stats.biggestHit, effectIcon('lens', 22, '#ffe27a')),
  ].join('');
  if (won) {
    const nextRival = OPPONENTS[match.opponentIndex + 1];
    const rewardCards = rewards.map((entry, index) => cardFace(entry, {
      size: 'reward',
      classes: `reward-card selectable ${chosenReward === index ? 'selected' : ''} ${chosenReward !== null && chosenReward !== index ? 'unchosen' : ''} flip-in`,
      key: String(index + 1),
      style: `--delay:${0.25 + index * 0.15}s`,
      attrs: `data-action="reward" data-index="${index}"`,
    })).join('');
    const nextLabel = isFinal ? 'Ledger complete — back to title' : `Next rival: ${nextRival.name} ›`;
    root.innerHTML = `<div class="result-screen victory">
      <div class="victory-rays"></div>
      <div class="result-head">
        <div class="result-kicker">${opponent.name} ${opponent.title} is outshone</div>
        <h1 class="result-word">${isFinal ? 'Champion' : 'Victory'}</h1>
        <div class="result-cause">Won on turn ${match.result.turn} with <b>${match.result.cause}</b></div>
      </div>
      <div class="breakdown">${breakdown}</div>
      ${isFinal ? `<div class="final-note">All three rivals beaten. The harbor is yours tonight.</div><div class="reward-head">Your winning deck</div><div class="final-deck">${finalDeck(deckIds)}</div>` :`<div class="reward-head">Choose a card for your deck <span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span></div><div class="rewards">${rewardCards}</div>`}
      <div class="result-actions">
        <button class="btn" data-action="next" ${!isFinal && chosenReward === null ? 'disabled' : ''}>${nextLabel} <span class="kbd">Enter</span></button>
        ${isFinal ? '' : '<button class="btn ghost small" data-action="skip-reward">Skip card</button>'}
      </div>
    </div>`;
  } else {
    root.innerHTML = `<div class="result-screen defeat">
      <div class="rain"></div>
      <div class="result-head">
        <div class="result-kicker">Your last lantern gutters out</div>
        <h1 class="result-word">Defeat</h1>
        <div class="result-cause">Extinguished on turn ${match.result.turn} by <b>${match.result.cause}</b></div>
      </div>
      <div class="defeat-body">
        <div class="defeat-rival">${crestSvg(opponent, 120)}<div><div class="defeat-name">${opponent.name}</div><div class="defeat-left">${match.enemy.life}/${match.enemy.maxLife} life left</div></div></div>
        <div class="breakdown">${breakdown}</div>
      </div>
      <div class="last-hand">
        <div class="last-hand-group"><span class="last-hand-label">Your last turn</span><div class="last-hand-cards">${match.plays.player.map((entry) => cardFace(entry, { size: 'lane' })).join('') || '<span class="dim">no cards played</span>'}</div></div>
        <span class="versus">vs</span>
        <div class="last-hand-group"><span class="last-hand-label">${opponent.name}'s finishing turn</span><div class="last-hand-cards">${match.lastRivalPlays.map((entry) => cardFace(entry, { size: 'lane' })).join('') || '<span class="dim">burn alone</span>'}${match.enemy.hand.map(() => cardBack({ size: 'back' })).join('')}</div></div>
      </div>
      <div class="tip">${effectIcon('lens', 20, '#9fd0ff')} ${rematchTip(match)}</div>
      <div class="result-actions">
        <button class="btn" data-action="retry">Rematch ${opponent.name} <span class="kbd">Enter</span></button>
        <button class="btn ghost" data-action="title">Title <span class="kbd">T</span></button>
      </div>
    </div>`;
  }
}
