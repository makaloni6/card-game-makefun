// Lantern Ledger's front door: scales the stage, holds the app state (screen, ladder run, duel,
// selection), turns actions into rule calls, plays the rival's turn step by step with motion and
// sound, and draws whichever screen is in front.
import { STAGE, DIFFICULTY_ORDER } from './config.js';
import { STARTER_DECK } from './cards/catalog.js';
import { OPPONENTS } from './ai/opponents.js';
import { createMatch, endPlayerTurn, finishRivalTurn, playCard, rivalPlayNext } from './rules/match.js';
import { pickRewards } from './rules/rewards.js';
import { freshSeed } from './random.js';
import { renderTitle } from './ui/title-view.js';
import { refreshSelection, renderTable } from './ui/table-view.js';
import { renderResult } from './ui/result-view.js';
import { renderHelp } from './ui/help-view.js';
import { bindInput } from './ui/input.js';
import { celebrate, flashStage, floatNumber, shake, slideFrom, stageRect } from './ui/effects.js';
import { EFFECT_COLORS } from './cards/effect-icons.js';
import { isMuted, playSound, setMuted, unlockAudio } from './audio/synth.js';
import { loadProgress, saveProgress } from './save/progress.js';
import { buildDefeatScene, buildTableScene, buildVictoryScene, SCENE_SEEDS } from './shots/scenes.js';

const stage = document.getElementById('stage');
const screens = {
  title: document.getElementById('screen-title'),
  table: document.getElementById('screen-table'),
  result: document.getElementById('screen-result'),
};
const helpOverlay = document.getElementById('overlay-help');
const announcer = document.getElementById('announcer');

const app = {
  screen: 'title',
  helpOpen: false,
  progress: loadProgress(),
  run: null,
  match: null,
  rewards: [],
  chosenReward: null,
  ui: { selectedUid: null, busy: false, freshUids: new Set(), freshOrder: [], muted: false },
};
app.ui.muted = app.progress.muted;
setMuted(app.ui.muted);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const pace = (ms) => (reducedMotion() ? Math.min(ms, 200) : ms);

/** Fit the 1280×800 stage to the window. */
function fitStage() {
  const scale = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height);
  stage.style.transform = `scale(${scale})`;
}

/** Say something to screen readers. */
function announce(text) {
  announcer.textContent = text;
}

/** Draw the screen in front, and the help overlay when open. */
function render() {
  for (const [name, element] of Object.entries(screens)) element.hidden = name !== app.screen;
  if (app.screen === 'title') renderTitle(screens.title, { progress: app.progress, difficultyKey: app.progress.difficulty });
  if (app.screen === 'table' && app.match) renderTable(screens.table, app.match, app.ui);
  if (app.screen === 'result' && app.match) {
    renderResult(screens.result, { match: app.match, rewards: app.rewards, chosenReward: app.chosenReward, isFinal: isFinalWin(), deckIds: app.run?.deckIds ?? [] });
  }
  helpOverlay.hidden = !app.helpOpen;
  if (app.helpOpen) renderHelp(helpOverlay);
}

const isFinalWin = () => app.match?.result?.winner === 'player' && app.match.opponentIndex === OPPONENTS.length - 1;

/** Begin (or restart) the duel for the current ladder run, dealing the hand with motion. */
function startDuel() {
  app.match = createMatch({ opponentIndex: app.run.opponentIndex, deckIds: app.run.deckIds, difficultyKey: app.progress.difficulty, seed: freshSeed() });
  app.ui.selectedUid = null;
  app.ui.busy = false;
  markFresh(app.match.player.hand.map((entry) => entry.uid));
  app.screen = 'table';
  render();
  dealSounds(app.match.player.hand.length);
  announce(`Duel against ${app.match.opponent.name}. Your turn.`);
}

/** Mark cards as newly dealt so they fly in from the deck. */
function markFresh(uids) {
  app.ui.freshUids = new Set(uids);
  app.ui.freshOrder = [...uids];
  setTimeout(() => { app.ui.freshUids = new Set(); }, 50);
}

function dealSounds(count) {
  for (let index = 0; index < count; index += 1) setTimeout(() => playSound('deal'), index * 90);
}

/** Start a fresh ladder or continue the saved one. */
function startLadder() {
  const progress = app.progress;
  const continuing = progress.furthest > 0 && progress.furthest < OPPONENTS.length;
  app.run = {
    opponentIndex: continuing ? progress.furthest : 0,
    deckIds: continuing && Array.isArray(progress.deck) ? [...progress.deck] : [...STARTER_DECK],
  };
  if (!continuing) {
    progress.furthest = 0;
    progress.deck = [...STARTER_DECK];
    saveProgress(progress);
  }
  startDuel();
}

/** Float numbers and shakes for what one resolved card did. */
function showOutcomeEffects(outcome) {
  const anchor = (name) => screens.table.querySelector(`[data-anchor="${name}"]`);
  const lifeAnchor = (side) => anchor(side === 'enemy' ? 'enemy-life' : 'player-life');
  for (const event of outcome.events) {
    if (event.type === 'hit') {
      if (event.amount > 0) floatNumber(lifeAnchor(event.target), `−${event.amount}`, '#ff5a4a');
      if (event.absorbed > 0) floatNumber(lifeAnchor(event.target), `${event.absorbed} blocked`, EFFECT_COLORS.guard, { size: 24 });
      shake(screens.table.querySelector(event.target === 'enemy' ? '.rival-bar' : '.player-bar'));
      if (event.target === 'player' && event.amount > 0) {
        flashStage();
        playSound('hurt');
      } else playSound('hit');
    }
    if (event.type === 'thorns') floatNumber(lifeAnchor(event.target), `−${event.amount} thorns`, EFFECT_COLORS.thorns, { size: 28 });
    if (event.type === 'block') { floatNumber(lifeAnchor(event.target), `+${event.amount} block`, EFFECT_COLORS.guard, { size: 34 }); playSound('block'); }
    if (event.type === 'heal') { floatNumber(lifeAnchor(event.target), `+${event.amount}`, EFFECT_COLORS.mend); playSound('heal'); }
    if (event.type === 'burn') { floatNumber(lifeAnchor(event.target), `burn ${event.amount}`, EFFECT_COLORS.burn, { size: 34 }); playSound('burn'); }
    if (event.type === 'weaken') floatNumber(lifeAnchor(event.target), `hits −${event.amount}`, EFFECT_COLORS.weaken, { size: 30 });
    if (event.type === 'thorns-up') floatNumber(lifeAnchor(event.target), `thorns ${event.amount}`, EFFECT_COLORS.thorns, { size: 30 });
    if (event.type === 'lens') floatNumber(lifeAnchor(event.target), 'lens ×2', EFFECT_COLORS.lens, { size: 30 });
  }
  if (outcome.chainBonus || outcome.runBonus) {
    const tags = [outcome.chainBonus ? `CHAIN +${outcome.chainBonus}` : '', outcome.runBonus ? `RUN +${outcome.runBonus}` : ''].filter(Boolean).join('  ');
    floatNumber(screens.table.querySelector('.lane'), tags, '#ffcf5a', { size: 32 });
    playSound('chain');
  }
}

/** Play the selected card. */
function playSelected() {
  const match = app.match;
  if (!match || app.ui.busy || match.phase !== 'player' || !app.ui.selectedUid) return;
  const handCard = screens.table.querySelector(`.hand [data-uid="${app.ui.selectedUid}"]`);
  const fromRect = handCard ? stageRect(handCard) : null;
  const handBefore = new Set(match.player.hand.map((entry) => entry.uid));
  const outcome = playCard(match, app.ui.selectedUid);
  if (outcome.error) {
    shake(handCard);
    playSound('click');
    announce(outcome.error);
    return;
  }
  app.ui.selectedUid = null;
  const drawn = match.player.hand.filter((entry) => !handBefore.has(entry.uid)).map((entry) => entry.uid);
  if (drawn.length) markFresh(drawn);
  playSound('play');
  render();
  slideFrom(screens.table.querySelector(`.lane [data-uid="${outcome.card.uid}"]`), fromRect);
  showOutcomeEffects(outcome);
  announce(match.log.at(-1)?.text ?? '');
  if (match.phase === 'over') finishDuel();
}

/** Where the rival's face-down hand sits, so a card it plays can slide out of it. */
function rivalFanRect() {
  const fan = screens.table.querySelector('.rival-fan .card:last-child');
  return fan ? stageRect(fan) : null;
}

/** End the player's turn and play out the rival's planned cards one by one. */
async function endTurn() {
  const match = app.match;
  if (!match || app.ui.busy || match.phase !== 'player') return;
  app.ui.busy = true;
  app.ui.selectedUid = null;
  const enemyLifeBefore = match.enemy.life;
  endPlayerTurn(match);
  playSound('turn');
  render();
  if (match.enemy.life < enemyLifeBefore) floatNumber(screens.table.querySelector('[data-anchor="enemy-life"]'), `−${enemyLifeBefore - match.enemy.life} burn`, EFFECT_COLORS.burn);
  if (match.phase === 'over') return finishDuel();
  await wait(pace(650));
  let fanRect = rivalFanRect();
  let outcome = rivalPlayNext(match);
  while (outcome) {
    render();
    slideFrom(screens.table.querySelector(`.rival-row [data-uid="${outcome.card.uid}"]`), fanRect, 460);
    playSound('play');
    showOutcomeEffects(outcome);
    announce(match.log.at(-1)?.text ?? '');
    if (match.phase === 'over') return finishDuel();
    await wait(pace(850));
    fanRect = rivalFanRect();
    outcome = rivalPlayNext(match);
  }
  const handBefore = new Set(match.player.hand.map((entry) => entry.uid));
  const playerLifeBefore = match.player.life;
  finishRivalTurn(match);
  markFresh(match.player.hand.filter((entry) => !handBefore.has(entry.uid)).map((entry) => entry.uid));
  app.ui.busy = false;
  render();
  dealSounds(app.ui.freshOrder.length);
  if (match.player.life < playerLifeBefore) floatNumber(screens.table.querySelector('[data-anchor="player-life"]'), `−${playerLifeBefore - match.player.life} burn`, EFFECT_COLORS.burn);
  if (match.phase === 'over') return finishDuel();
  announce(`Turn ${match.turn}. ${match.opponent.name} intends ${match.intent.attack} damage.`);
  return undefined;
}

/** The duel has ended: record it and move to the victory or defeat screen after a beat. */
async function finishDuel() {
  const match = app.match;
  app.ui.busy = true;
  const won = match.result.winner === 'player';
  const progress = app.progress;
  if (won) {
    progress.wins += 1;
    progress.furthest = Math.max(progress.furthest, match.opponentIndex + 1);
    if (isFinalWin()) progress.champion += 1;
    app.rewards = isFinalWin() ? [] : pickRewards(match.rng);
  } else {
    progress.losses += 1;
    app.rewards = [];
  }
  progress.deck = [...app.run.deckIds];
  saveProgress(progress);
  app.chosenReward = null;
  await wait(pace(1100));
  showResultScreen();
}

function showResultScreen() {
  const won = app.match.result.winner === 'player';
  app.screen = 'result';
  render();
  if (won) {
    celebrate(screens.result.querySelector('.result-screen'));
    playSound('win');
  } else playSound('lose');
  announce(won ? 'Victory!' : 'Defeat.');
}

/** Leave the result screen forward: next rival (with the chosen card), or back to the title after the final win. */
function confirmResult() {
  const match = app.match;
  if (match.result.winner !== 'player') return startDuel();
  if (isFinalWin()) {
    app.progress.furthest = 0;
    saveProgress(app.progress);
    app.screen = 'title';
    return render();
  }
  if (app.chosenReward === null) return undefined;
  advanceLadder(app.rewards[app.chosenReward]?.id);
  return undefined;
}

function advanceLadder(rewardId) {
  if (rewardId) app.run.deckIds.push(rewardId);
  app.run.opponentIndex += 1;
  app.progress.deck = [...app.run.deckIds];
  saveProgress(app.progress);
  startDuel();
}

/** Show a changed selection: in place when the table is up (so the card glides), else a full draw. */
function showSelection() {
  if (app.screen === 'table' && !app.helpOpen && refreshSelection(screens.table, app.match, app.ui)) return undefined;
  return render();
}

/** Every action from mouse or keyboard. */
function onAction(action, detail) {
  unlockAudio();
  const match = app.match;
  switch (action) {
    case 'help': app.helpOpen = true; playSound('click'); return render();
    case 'close-help': app.helpOpen = false; return render();
    case 'mute':
      app.ui.muted = !app.ui.muted;
      setMuted(app.ui.muted);
      app.progress.muted = app.ui.muted;
      saveProgress(app.progress);
      return render();
    case 'start': playSound('click'); return startLadder();
    case 'difficulty':
    case 'cycle-difficulty': {
      const order = DIFFICULTY_ORDER;
      app.progress.difficulty = action === 'difficulty' ? detail.key : order[(order.indexOf(app.progress.difficulty) + 1) % order.length];
      saveProgress(app.progress);
      playSound('click');
      return render();
    }
    case 'select': {
      if (!match || app.ui.busy || match.phase !== 'player') return undefined;
      const chosen = match.player.hand[detail.index];
      if (!chosen) return undefined;
      if (app.ui.selectedUid === chosen.uid) return playSelected();
      app.ui.selectedUid = chosen.uid;
      playSound('select');
      return showSelection();
    }
    case 'prev':
    case 'next-card': {
      if (!match || match.phase !== 'player' || match.player.hand.length === 0) return undefined;
      const hand = match.player.hand;
      const current = hand.findIndex((entry) => entry.uid === app.ui.selectedUid);
      const step = action === 'prev' ? -1 : 1;
      const next = current < 0 ? (step > 0 ? 0 : hand.length - 1) : (current + step + hand.length) % hand.length;
      app.ui.selectedUid = hand[next].uid;
      playSound('select');
      return showSelection();
    }
    case 'clear': app.ui.selectedUid = null; return showSelection();
    case 'play': return playSelected();
    case 'end-turn': return endTurn();
    case 'reward':
      if (app.screen !== 'result' || !app.rewards[detail.index]) return undefined;
      app.chosenReward = detail.index;
      playSound('select');
      return render();
    case 'skip-reward': return advanceLadder(null);
    case 'next':
    case 'confirm': return confirmResult();
    case 'retry': return startDuel();
    case 'title': app.screen = 'title'; return render();
    default: return undefined;
  }
}

/** Set the app to a screenshot scene (?shot=title|table|victory|defeat). */
function stageShot(name, seed) {
  if (name === 'title') {
    app.progress = { ...app.progress, furthest: 1, wins: 1, losses: 0, champion: 0, difficulty: 'standard' };
    app.screen = 'title';
    return render();
  }
  if (name === 'table') {
    const scene = buildTableScene(seed ?? SCENE_SEEDS.table);
    app.match = scene.match;
    app.run = { opponentIndex: 1, deckIds: [] };
    app.ui.selectedUid = scene.selectedUid;
    app.screen = 'table';
    render();
    const hit = scene.lastOutcome?.events.find((event) => event.type === 'hit' && event.target === 'enemy');
    if (hit?.amount > 0) floatNumber(screens.table.querySelector('[data-anchor="enemy-life"]'), `−${hit.amount}`, '#ff5a4a', { persist: true });
    return undefined;
  }
  const scene = name === 'defeat' ? buildDefeatScene(seed ?? SCENE_SEEDS.defeat) : buildVictoryScene(seed ?? SCENE_SEEDS.victory);
  app.match = scene.match;
  app.run = { opponentIndex: scene.match.opponentIndex, deckIds: [] };
  app.rewards = scene.match.result?.winner === 'player' ? pickRewards(scene.match.rng) : [];
  app.chosenReward = app.rewards.length ? 1 : null;
  return showResultScreen();
}

fitStage();
window.addEventListener('resize', fitStage);
bindInput(stage, () => (app.helpOpen ? 'help' : app.screen), onAction);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  setMuted(true);
  stageShot(shot, params.has('seed') ? Number(params.get('seed')) : undefined);
} else {
  render();
}
window.__ledger = { app, isMuted };
