// The saved ledger: how far up the ladder you have climbed, wins and losses, your difficulty and
// sound setting. Kept in localStorage when the browser allows it; otherwise the game simply plays
// without saving.

const KEY = 'lantern-ledger/v1';

const DEFAULTS = { furthest: 0, wins: 0, losses: 0, champion: 0, difficulty: 'standard', muted: false };

/** The saved progress, or the defaults when nothing is saved or storage is unavailable. */
export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Save progress; quietly does nothing when storage is unavailable. */
export function saveProgress(progress) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // No storage (private mode, file:// restrictions): play on unsaved.
  }
}
