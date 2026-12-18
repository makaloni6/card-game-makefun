// The title screen: the night harbor, the game's name, how it plays in three lines, the start
// button, difficulty, the three rivals of the ladder with your progress, and a fan of cards.
import { OPPONENTS, crestSvg } from '../ai/opponents.js';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../config.js';
import { cardById, STARTER_DECK } from '../cards/catalog.js';
import { cardFace } from './card-view.js';
import { effectIcon } from '../cards/effect-icons.js';
import { SUITS, SUIT_ORDER, suitGlyph } from '../cards/suits.js';

const FAN = ['harbor-blaze', 'breakwater', 'rosehook', 'nova'];

/** Distant harbor lights on the water, placed by a fixed pattern so the scene never jumps. */
function harborLights() {
  const lights = [];
  for (let index = 0; index < 26; index += 1) {
    const left = (index * 37.3) % 100;
    const top = 61 + ((index * 13.7) % 9);
    const size = 3 + (index % 4);
    lights.push(`<span class="harbor-light" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%;width:${size}px;height:${size}px;animation-delay:${(-(index % 7) * 0.6).toFixed(1)}s"></span>`);
  }
  return lights.join('');
}

/** Draw the title screen into `root`. */
export function renderTitle(root, { progress, difficultyKey }) {
  const next = Math.min(progress.furthest, OPPONENTS.length - 1);
  const ladder = OPPONENTS.map((opponent, index) => {
    const status = index < progress.furthest ? 'beaten' : index === next ? 'next' : 'locked';
    const label = status === 'beaten' ? '✓ Beaten' : status === 'next' ? 'Next rival' : `Rival ${index + 1}`;
    return `<div class="rival-tile ${status}" style="--rival:${opponent.color}">
      <span class="rung">${index + 1}</span>
      ${crestSvg(opponent, 74)}
      <div class="tile-name">${opponent.name}</div>
      <div class="tile-title">${opponent.title}</div>
      <div class="tile-temper">${opponent.temper}</div>
      <div class="tile-life">${effectIcon('life', 16, '#ff5a6e')} ${opponent.life} life</div>
      <div class="tile-status">${label}</div>
    </div>`;
  }).join('<span class="ladder-arrow">›</span>');
  const fan = FAN.map((id, index) => cardFace({ ...cardById(id), uid: `fan-${index}` }, { size: 'hand', classes: 'fan-card', style: `--i:${index}` })).join('');
  const difficulty = DIFFICULTY_ORDER.map((key) => `<button class="seg ${key === difficultyKey ? 'on' : ''}" data-action="difficulty" data-key="${key}">${DIFFICULTIES[key].label}</button>`).join('');
  const startLabel = progress.furthest > 0 && progress.furthest < OPPONENTS.length ? `Continue vs ${OPPONENTS[next].name}` : 'Begin the ledger';
  root.innerHTML = `<div class="title-screen">
    <div class="sky"><span class="moon"></span></div>
    <div class="water"></div>
    <div class="pier"></div>
    ${harborLights()}
    <div class="title-left">
      <div class="title-kicker">A harbor-night card duel</div>
      <h1 class="game-name"><span class="lantern-mark"></span>Lantern<br>Ledger</h1>
      <ul class="how-short">
        <li><span class="rule-icons">${suitGlyph('ember', 26)}${suitGlyph('ember', 26)}${suitGlyph('ember', 26)}</span><span><b>Chain</b> — same suit in a row: +1, +2, +3</span></li>
        <li><span class="rule-icons num-run"><i>3</i><i>4</i><i>5</i></span><span><b>Run</b> — each value one higher: +2</span></li>
        <li><span class="rule-icons">${effectIcon('strike', 26, '#ff8a6b')}${effectIcon('guard', 26, '#8cc8ff')}</span><span><b>Read the intent</b> — the rival shows its next move</span></li>
      </ul>
      <div class="title-actions">
        <button class="btn start-btn" data-action="start">${startLabel} <span class="kbd">Enter</span></button>
        <button class="btn ghost" data-action="help">How to play <span class="kbd">H</span></button>
      </div>
      <div class="difficulty"><span class="diff-label">Difficulty <span class="kbd">D</span></span>${difficulty}</div>
      <div class="record">Ledger: <b>${progress.wins}</b> wins · <b>${progress.losses}</b> losses${progress.champion ? ` · <b>${progress.champion}</b>× champion` : ''}</div>
    </div>
    <div class="title-right">
      <div class="fan">${fan}</div>
      <div class="ladder-head">Three rivals on the night quay</div>
      <div class="ladder">${ladder}</div>
    </div>
    <div class="title-foot">
      <span>Your starting deck: <b>${STARTER_DECK.length}</b> cards</span>
      ${SUIT_ORDER.map((suit) => `<span class="deck-count" style="color:${SUITS[suit].color}">${suitGlyph(suit, 24)}<b>${STARTER_DECK.filter((id) => cardById(id).suit === suit).length}</b> ${SUITS[suit].name}</span>`).join('')}
      <span class="foot-sep">·</span>
      <span>Win a duel → add 1 of 3 cards</span>
      <span class="foot-sep">·</span>
      <span>Keyboard <span class="kbd">1</span>–<span class="kbd">5</span> <span class="kbd">Enter</span> <span class="kbd">E</span> or mouse</span>
    </div>
  </div>`;
}
