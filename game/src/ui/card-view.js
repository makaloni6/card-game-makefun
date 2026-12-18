// Card faces and card backs as HTML. A face shows the value big in its corner with the suit's
// shape under it, the lantern cost in a badge, the suit's shape large in the middle with the
// effect's pictogram, the name and a one-line rule.
import { SUITS, suitGlyph } from '../cards/suits.js';
import { cardRulesText } from '../cards/catalog.js';
import { effectIcon } from '../cards/effect-icons.js';

const LANTERN_ICON = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="#ffcf5a" d="M9 2h6v2H9Zm-2 3h10l1 13H6Zm1 14h8v3H8Z"/><path fill="#fff6d0" d="M12 8c1 2 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-2 1.5-3 2.5-5Z"/></svg>';

/**
 * A card face. `size` is hand, lane, mini or reward; `classes` adds states (selected, dim,
 * dealt…); `key` prints a keyboard hint; `badge` prints a combo tag above the card.
 */
export function cardFace(card, { size = 'hand', classes = '', key = '', badge = '', attrs = '', style: extraStyle = '' } = {}) {
  const suit = SUITS[card.suit];
  const style = `--suit:${suit.color};--suit-deep:${suit.deep};--suit-light:${suit.light};${extraStyle}`;
  return `<div class="card face suit-${card.suit} size-${size} ${classes}" data-uid="${card.uid ?? ''}" style="${style}" ${attrs}>
    ${badge ? `<span class="card-badge">${badge}</span>` : ''}
    <div class="card-corner"><span class="card-value">${card.value}</span>${suitGlyph(card.suit, '1.15em')}</div>
    <div class="card-cost" title="Lantern cost">${LANTERN_ICON}<b>${card.cost}</b></div>
    <div class="card-art">${suitGlyph(card.suit, '4.6em', 'art-glyph')}<span class="card-kind kind-${card.kind}">${effectIcon(card.kind, '1.35em')}</span></div>
    <div class="card-name">${card.name}</div>
    <div class="card-rules">${cardRulesText(card)}</div>
    ${key ? `<span class="card-key">${key}</span>` : ''}
  </div>`;
}

/** A face-down card from the night-harbor deck. */
export function cardBack({ size = 'back', classes = '', style = '' } = {}) {
  return `<div class="card back size-${size} ${classes}" style="${style}"><div class="back-ring">${LANTERN_ICON}</div></div>`;
}

/** The little lantern used in cost badges and the lantern row. */
export function lanternIcon() {
  return LANTERN_ICON;
}
