// The duel table as HTML: the rival across the felt (crest, life, face-down hand, intent), the
// felt itself (log, the cards played this turn with their chain and run tags, the preview of the
// selected card) and the player's side (life, lanterns, hand, piles, end turn).
import { cardBack, cardFace, lanternIcon } from './card-view.js';
import { crestSvg } from '../ai/opponents.js';
import { effectIcon, EFFECT_COLORS } from '../cards/effect-icons.js';
import { SUITS, suitGlyph } from '../cards/suits.js';
import { comboBonus, forecastCard } from '../rules/combat.js';
import { whyUnplayable } from '../rules/match.js';
import { CHAIN_STEP, RUN_BONUS } from '../config.js';

/** A life bar with its number; `preview` marks the slice a selected card would take. */
function lifeBar(fighter, anchor, preview = null) {
  const pct = (value) => `${Math.max(0, Math.min(100, (100 * value) / fighter.maxLife)).toFixed(1)}%`;
  const slice = preview !== null && preview < fighter.life
    ? `<div class="life-slice" style="left:${pct(preview)};width:calc(${pct(fighter.life)} - ${pct(preview)})"></div>` : '';
  const low = fighter.life <= fighter.maxLife * 0.3 ? 'low' : '';
  return `<div class="lifebar ${low}" data-anchor="${anchor}">
    <div class="life-fill" style="width:${pct(fighter.life)}"></div>${slice}
    <span class="life-heart">${effectIcon('life', 26, '#ff5a6e')}</span>
    <span class="life-num">${fighter.life}<small>/${fighter.maxLife}</small></span>
  </div>`;
}

/** Status chips: block, burn, undertow, thorns, lens. */
function statusChips(fighter) {
  const chips = [];
  const chip = (kind, value, label) => chips.push(`<span class="chip" style="--chip:${EFFECT_COLORS[kind]}" title="${label}">${effectIcon(kind, 18)}<b>${value}</b></span>`);
  if (fighter.block > 0) chip('guard', fighter.block, 'Block');
  if (fighter.burn > 0) chip('burn', fighter.burn, 'Burn');
  if (fighter.weak > 0) chip('weaken', `−${fighter.weak}`, 'Undertow: hits weakened');
  if (fighter.thorns > 0) chip('thorns', fighter.thorns, 'Thorns');
  if (fighter.lens > 0) chip('lens', '×2', 'Lens: next hit doubled');
  return `<div class="chips">${chips.join('')}</div>`;
}

/** The rival's intent bubble: what its planned cards add up to, as icons and numbers. */
function intentBubble(match) {
  const intent = match.intent;
  const name = match.opponent.name;
  if (!intent || match.phase === 'over') return '<div class="intent idle"></div>';
  const items = [];
  const item = (kind, value, note = '') => items.push(`<span class="intent-item" style="--fx:${EFFECT_COLORS[kind]}">${effectIcon(kind, 30)}<b>${value}</b>${note ? `<small>${note}</small>` : ''}</span>`);
  if (intent.attack > 0) item('strike', intent.attack, intent.hits > 1 ? `${intent.hits} hits` : 'hit');
  if (intent.burn > 0) item('burn', intent.burn, 'burn');
  if (intent.block > 0) item('guard', intent.block, 'block');
  if (intent.weaken > 0) item('weaken', intent.weaken, 'undertow');
  if (intent.heal > 0) item('mend', intent.heal, 'heal');
  if (intent.thorns > 0) item('thorns', intent.thorns, 'thorns');
  if (intent.lens > 0 && intent.attack === 0) item('lens', '×2', 'lens');
  if (items.length === 0) items.push('<span class="intent-rest">Gathering lanterns</span>');
  const landing = Math.max(0, intent.attack - match.player.block);
  const foot = intent.attack > 0
    ? `Lands on you: <b class="${landing === 0 ? 'safe' : ''}">${landing}</b>${match.player.block > 0 ? ` <span class="dim">after your ${match.player.block} block</span>` : ''}`
    : 'No attack coming';
  const pips = intent.suits.map((suit) => suitGlyph(suit, 18)).join('');
  return `<div class="intent" data-anchor="intent">
    <div class="intent-head">${name} intends <span class="intent-pips" title="Suits of the planned cards">${pips}</span></div>
    <div class="intent-items">${items.join('')}</div>
    <div class="intent-foot">${foot}</div>
  </div>`;
}

/** The rival's face-down hand, fanned, with its pile counts. */
function rivalHand(match) {
  const count = match.enemy.hand.length;
  const backs = match.enemy.hand.map((entry, index) => {
    const offset = index - (count - 1) / 2;
    return cardBack({ classes: 'rival-back', style: `transform: translateY(${Math.abs(offset) * 4}px) rotate(${offset * 6}deg)` });
  }).join('');
  return `<div class="rival-hand">
    <div class="rival-fan">${backs}</div>
    <div class="pile-line"><b>${count}</b> cards in hand · deck ${match.enemy.deck.length} · discard ${match.enemy.discard.length}</div>
  </div>`;
}

/** The last few log lines. */
function logPanel(match) {
  const lines = match.log.slice(-6).map((entry) => `<li class="tone-${entry.tone}">${entry.text}</li>`).join('');
  return `<div class="log"><div class="panel-title">Ledger</div><ul>${lines}</ul></div>`;
}

/** The cards played this turn, each tagged with the chain or run it made. */
function playLane(match) {
  const plays = match.plays.player;
  const playerCards = plays.map((entry, index) => {
    const combo = comboBonus(plays.slice(0, index), entry);
    const tags = [];
    if (combo.chainBonus) tags.push(`CHAIN +${combo.chainBonus}`);
    if (combo.runBonus) tags.push(`RUN +${combo.runBonus}`);
    return cardFace(entry, { size: 'lane', badge: tags.join(' · '), classes: index === plays.length - 1 ? 'snap lane-card' : 'lane-card' });
  }).join('');
  const meter = comboMeter(plays);
  const rivalCards = (match.phase === 'rival' ? match.plays.enemy : match.lastRivalPlays)
    .map((entry) => cardFace(entry, { size: 'mini', classes: 'flip-in' })).join('');
  const turnLabel = match.phase === 'rival' ? `${match.opponent.name}'s move` : match.phase === 'over' ? 'Duel over' : 'Your move';
  return `<div class="lane">
    <div class="turn-chip">Turn ${match.turn} · <b>${turnLabel}</b></div>
    <div class="lane-row rival-row"><span class="lane-label">${match.opponent.name} ${match.phase === 'rival' ? 'plays' : 'last played'}</span><div class="lane-cards">${rivalCards || '<span class="lane-empty">—</span>'}</div></div>
    <div class="lane-row player-row"><span class="lane-label">Your plays this turn</span><div class="lane-cards">${playerCards || '<span class="lane-empty">Play cards here — same suit chains, climbing values run</span>'}</div>${meter}</div>
  </div>`;
}

/** The live combo meter beside this turn's plays: the chain and run so far, and what extends them. */
function comboMeter(plays) {
  if (plays.length === 0) return '';
  const last = plays.at(-1);
  const combo = comboBonus(plays.slice(0, -1), last);
  const runValues = [];
  for (let index = plays.length - combo.runLength; index < plays.length; index += 1) runValues.push(plays[index].value);
  return `<div class="combo-meter">
    <div class="meter chain ${combo.chainLength > 1 ? 'hot' : ''}" style="--suit:${SUITS[last.suit].color}">${suitGlyph(last.suit, 26)}<span>CHAIN</span><b>×${combo.chainLength}</b></div>
    <div class="meter run ${combo.runLength > 1 ? 'hot' : ''}"><span>RUN</span><b>${runValues.join('→')}</b></div>
    <div class="meter next">next: ${suitGlyph(last.suit, 18)} +${combo.chainLength * CHAIN_STEP} or a <b>${last.value + 1}</b> +${RUN_BONUS}</div>
  </div>`;
}

/** The preview of the selected card: its number worked out, and what it does to the rival. */
function previewPanel(match, selected) {
  if (!selected) {
    const last = match.plays.player.at(-1);
    const hints = last
      ? `<p>${suitGlyph(last.suit, 22)} <b>${SUITS[last.suit].name}</b> next → chain <b>+${comboBonus(match.plays.player, { suit: last.suit, value: -9 }).chainBonus}</b></p>
         <p><span class="big-num">${last.value + 1}</span> next → run <b>+2</b></p>`
      : '<p>Same suit in a row → <b>chain</b> +1, +2, +3…</p><p>Each value one higher → <b>run</b> +2</p>';
    return `<div class="preview idle"><div class="panel-title">Combos</div>${hints}<p class="dim">Select a card to see what it will do.</p></div>`;
  }
  const forecast = forecastCard(match, 'player', selected);
  const reason = whyUnplayable(match, selected);
  const parts = [`<span class="calc base">${selected.value}</span>`];
  if (forecast.chainBonus) parts.push(`<span class="calc chain">+${forecast.chainBonus} chain</span>`);
  if (forecast.runBonus) parts.push(`<span class="calc run">+${forecast.runBonus} run</span>`);
  const hit = forecast.events.find((event) => event.type === 'hit');
  if (hit?.doubled) parts.push('<span class="calc lens">×2 lens</span>');
  if (hit?.trimmed) parts.push(`<span class="calc weak">−${hit.trimmed} undertow</span>`);
  const total = hit ? hit.amount + hit.absorbed : forecast.magnitude;
  let effect = '';
  const rival = match.opponent.name;
  if (hit) effect = `Hits ${rival} for <b>${hit.amount}</b>${hit.absorbed ? ` <span class="dim">(${hit.absorbed} blocked)</span>` : ''}`;
  for (const event of forecast.events) {
    if (event.type === 'block') effect = `You gain <b>${event.amount}</b> block`;
    if (event.type === 'burn') effect = `${rival} burns <b>${event.amount}</b> next turn`;
    if (event.type === 'weaken') effect = `${rival}'s hits −<b>${event.amount}</b> next turn`;
    if (event.type === 'heal') effect = `You heal <b>${event.amount}</b>`;
    if (event.type === 'thorns-up') effect = `Each hit on you costs ${rival} <b>${event.amount}</b>`;
    if (event.type === 'lens') effect = 'Your next hit this turn is doubled';
    if (event.type === 'kindle') effect = 'Light 1 more lantern and draw a card';
    if (event.type === 'thorns' && event.target === 'player') effect += ` · thorns cost you ${event.amount}`;
  }
  const lethal = forecast.after.enemy <= 0 ? '<span class="lethal">LETHAL</span>' : '';
  const lifeLine = forecast.after.enemy !== forecast.before.enemy
    ? `<div class="life-change">${rival} <b>${forecast.before.enemy}</b> → <b class="after">${forecast.after.enemy}</b> ${lethal}</div>` : '';
  return `<div class="preview" style="--suit:${SUITS[selected.suit].color}">
    <div class="panel-title">${suitGlyph(selected.suit, 20)} ${selected.name}</div>
    <div class="calc-line">${parts.join('')}<span class="calc eq">= ${total}</span></div>
    <div class="effect-line">${effectIcon(selected.kind, 22, EFFECT_COLORS[selected.kind])} ${effect}</div>
    ${lifeLine}
    ${reason ? `<div class="cannot">${reason}</div>` : '<button class="btn small play-btn" data-action="play">Play <span class="kbd">Enter</span></button>'}
  </div>`;
}

/** The lantern row: lit lanterns are what you can still spend this turn. */
function lanternRow(fighter) {
  const lamps = [];
  for (let index = 0; index < Math.max(fighter.maxEnergy ?? 0, fighter.energy); index += 1) {
    lamps.push(`<span class="lamp ${index < fighter.energy ? 'lit' : ''}">${lanternIcon()}</span>`);
  }
  return `<div class="lanterns" title="Lanterns: spend them to play cards"><div class="lamps">${lamps.join('')}</div><span class="lamp-count"><b>${fighter.energy}</b>/${fighter.maxEnergy ?? fighter.energy} lanterns</span></div>`;
}

/** The player's hand, with keys 1–5, the selected card raised and unaffordable cards dimmed. */
function handRow(match, ui) {
  const hand = match.player.hand;
  return hand.map((entry, index) => {
    const classes = ['selectable'];
    if (entry.uid === ui.selectedUid) classes.push('selected');
    if (whyUnplayable(match, entry)) classes.push('dim');
    const fresh = ui.freshUids?.has(entry.uid);
    if (fresh) classes.push('dealt');
    const offset = index - (hand.length - 1) / 2;
    const style = `--tilt:${offset * 2.5}deg;${fresh ? `--delay:${(ui.freshOrder?.indexOf(entry.uid) ?? 0) * 0.09}s` : ''}`;
    return cardFace(entry, { size: 'hand', classes: classes.join(' '), key: String(index + 1), style, attrs: `data-action="select" data-index="${index}"` });
  }).join('');
}

/** The selected hand card, and the rival life it would leave (null when it would not hurt). */
function selectionPreview(match, ui) {
  const selected = match.player.hand.find((entry) => entry.uid === ui.selectedUid) ?? null;
  let preview = null;
  if (selected && match.phase === 'player') {
    const forecast = forecastCard(match, 'player', selected);
    if (forecast.after.enemy < match.enemy.life) preview = forecast.after.enemy;
  }
  return { selected, preview };
}

/**
 * Change only what a new selection changes (the raised card, the preview panel, the slice of the
 * rival's life bar), so the card glides up with its CSS transition instead of being redrawn.
 * Returns false when the table is not drawn yet and a full render is needed.
 */
export function refreshSelection(root, match, ui) {
  const panel = root.querySelector('.preview');
  const bar = root.querySelector('[data-anchor="enemy-life"]');
  if (!panel || !bar) return false;
  const { selected, preview } = selectionPreview(match, ui);
  for (const element of root.querySelectorAll('.hand .card')) {
    element.classList.toggle('selected', element.dataset.uid === ui.selectedUid);
    element.classList.remove('dealt');
  }
  panel.outerHTML = previewPanel(match, match.phase === 'player' ? selected : null);
  bar.outerHTML = lifeBar(match.enemy, 'enemy-life', preview);
  return true;
}

/** Draw the whole table for the match into `root`. */
export function renderTable(root, match, ui) {
  const { selected, preview } = selectionPreview(match, ui);
  const opponent = match.opponent;
  root.innerHTML = `<div class="table phase-${match.phase}">
    <header class="rival-bar">
      <div class="rival-id">
        ${crestSvg(opponent, 96)}
        <div class="rival-text">
          <div class="rival-name">${opponent.name} <small>${opponent.title}</small></div>
          <div class="rival-temper" style="color:${opponent.color}">${opponent.temper} · ${opponent.tagline}</div>
          ${lifeBar(match.enemy, 'enemy-life', preview)}
          ${statusChips(match.enemy)}
        </div>
      </div>
      ${rivalHand(match)}
      ${intentBubble(match)}
    </header>
    <section class="felt">
      ${logPanel(match)}
      ${playLane(match)}
      ${previewPanel(match, match.phase === 'player' ? selected : null)}
    </section>
    <footer class="player-bar">
      <div class="player-stats">
        <div class="player-name">You <small>${match.difficulty.label}</small></div>
        ${lifeBar(match.player, 'player-life')}
        ${statusChips(match.player)}
        ${lanternRow(match.player)}
      </div>
      <div class="hand" data-anchor="hand">${handRow(match, ui)}</div>
      <div class="player-side">
        <div class="piles">
          <div class="pile" data-anchor="deck">${cardBack({ size: 'mini', classes: 'pile-back' })}<span><b>${match.player.deck.length}</b> deck</span></div>
          <div class="pile">${effectIcon('discard', 30, '#c9b896')}<span><b>${match.player.discard.length}</b> discard</span></div>
        </div>
        <button class="btn end-turn" data-action="end-turn" ${match.phase !== 'player' || ui.busy ? 'disabled' : ''}>End turn <span class="kbd">E</span></button>
      </div>
    </footer>
    <div class="hint-bar"><span class="kbd">1</span>–<span class="kbd">5</span> select · <span class="kbd">←</span><span class="kbd">→</span> move · <span class="kbd">Enter</span> play · <span class="kbd">E</span> end turn · <span class="kbd">Esc</span> clear · <span class="kbd">H</span> how to play · <span class="kbd">M</span> sound</div>
    <div class="corner-buttons">
      <button class="icon-btn" data-action="help" title="How to play (H)">?</button>
      <button class="icon-btn" data-action="mute" title="Sound on/off (M)">${ui.muted ? '♪̸' : '♪'}</button>
    </div>
  </div>`;
}
