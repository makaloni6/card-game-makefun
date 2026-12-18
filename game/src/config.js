// Every tuning number of Lantern Ledger in one place: the stage size, the hand, the lantern
// (energy) curve, the combo bonuses and the three difficulty settings.

/** The fixed design stage; the page scales it to fit the window. */
export const STAGE = { width: 1280, height: 800 };

/** Cards drawn up to at the start of each turn, and the most a hand may ever hold. */
export const HAND_SIZE = 5;
export const HAND_LIMIT = 7;

/** Life of the player at Standard difficulty. */
export const PLAYER_LIFE = 44;

/** Lanterns lit on turn 1, and the most that can ever be lit. One more lights each turn. */
export const ENERGY_START = 3;
export const ENERGY_CAP = 6;

/** Chain: each card after the first of the same suit in a row adds this much more (+1, +2, +3…). */
export const CHAIN_STEP = 1;
/** Run: a card worth exactly one more than the card before it adds this much. */
export const RUN_BONUS = 2;

/** Burn deals its stacks at the start of its bearer's turn, then this share of it remains. */
export const BURN_DECAY = 0.5;

/** Difficulty: player life, opponent life bonus, opponent lantern bonus, and how loosely the opponent plans. */
export const DIFFICULTIES = {
  casual: { label: 'Casual', playerLife: 52, enemyLifeBonus: -6, enemyEnergyBonus: 0, jitter: 3.0 },
  standard: { label: 'Standard', playerLife: PLAYER_LIFE, enemyLifeBonus: 0, enemyEnergyBonus: 0, jitter: 0.8 },
  expert: { label: 'Expert', playerLife: 40, enemyLifeBonus: 6, enemyEnergyBonus: 1, jitter: 0 },
};
export const DIFFICULTY_ORDER = ['casual', 'standard', 'expert'];

/** Lanterns lit for a given turn number (1-based). */
export function lanternsForTurn(turn, bonus = 0) {
  return Math.min(ENERGY_START + turn - 1, ENERGY_CAP) + bonus;
}
