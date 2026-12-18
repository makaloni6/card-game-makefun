// "How to play": the suits, lanterns, chains, runs and the rival's intent, each shown with the
// same cards and icons the table uses.
import { SUITS, SUIT_ORDER, suitGlyph } from '../cards/suits.js';
import { cardById } from '../cards/catalog.js';
import { cardFace } from './card-view.js';
import { effectIcon, EFFECT_COLORS } from '../cards/effect-icons.js';

const mini = (id, badge = '') => cardFace({ ...cardById(id), uid: `help-${id}` }, { size: 'mini', badge });

/** Draw the help overlay into `root`. */
export function renderHelp(root) {
  const suits = SUIT_ORDER.map((key) => `<div class="help-suit" style="--suit:${SUITS[key].color}">${suitGlyph(key, 44)}<div><b>${SUITS[key].name}</b><span>${SUITS[key].blurb}</span></div></div>`).join('');
  root.innerHTML = `<div class="help-panel" role="dialog" aria-label="How to play">
    <h2>How to play</h2>
    <div class="help-grid">
      <section>
        <h3>The duel</h3>
        <p>Bring the rival's life to 0 before yours runs out. Each turn you light lanterns (3 on turn 1, one more each turn, up to 6) and spend them to play cards. Unplayed cards stay in your hand.</p>
        <h3>Four suits</h3>
        <div class="help-suits">${suits}</div>
      </section>
      <section>
        <h3>Chain — same suit in a row</h3>
        <div class="help-row">${mini('ember-jab')}${mini('wick-lash', '+1')}${mini('harbor-blaze', '+2')}</div>
        <h3>Run — each value one higher</h3>
        <div class="help-row">${mini('thistle-dart')}${mini('seawall', '+2')}${mini('rosehook', '+2')}</div>
        <p>Chain and run stack: order your plays.</p>
      </section>
      <section>
        <h3>Read the intent</h3>
        <div class="help-intent">${effectIcon('strike', 30, EFFECT_COLORS.strike)}<b>12</b>${effectIcon('guard', 30, EFFECT_COLORS.guard)}<b>4</b></div>
        <p>The rival picks its cards before you move and shows the total. It always does exactly that: block what is coming, or strike first.</p>
        <ul class="help-kinds">
          <li>${effectIcon('guard', 18, EFFECT_COLORS.guard)} Block soaks hits until your next turn</li>
          <li>${effectIcon('burn', 18, EFFECT_COLORS.burn)} Burn hits at turn start, ignores block, then halves</li>
          <li>${effectIcon('weaken', 18, EFFECT_COLORS.weaken)} Undertow cuts the foe's next hits</li>
          <li>${effectIcon('thorns', 18, EFFECT_COLORS.thorns)} Thorns hurt whoever hits you</li>
          <li>${effectIcon('lens', 18, EFFECT_COLORS.lens)} Lens doubles your next hit</li>
        </ul>
      </section>
    </div>
    <div class="help-keys"><span class="kbd">1</span>–<span class="kbd">5</span> select · <span class="kbd">Enter</span> play · <span class="kbd">E</span> end turn · <span class="kbd">Esc</span> close · mouse: click a card, click again to play</div>
    <button class="btn" data-action="close-help">Got it <span class="kbd">Esc</span></button>
  </div>`;
}
