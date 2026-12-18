// Mouse and keyboard, turned into named actions. Clicks are read from data-action attributes;
// keys are mapped per screen, so the same key means the obvious thing wherever you are.

/** Keys of each screen and the action each one sends. */
const KEYMAP = {
  help: { Escape: 'close-help', h: 'close-help', H: 'close-help', Enter: 'close-help' },
  title: { Enter: 'start', ' ': 'start', h: 'help', H: 'help', d: 'cycle-difficulty', D: 'cycle-difficulty', m: 'mute', M: 'mute' },
  table: {
    Enter: 'play', ' ': 'play', e: 'end-turn', E: 'end-turn', Escape: 'clear', ArrowLeft: 'prev', ArrowRight: 'next-card',
    h: 'help', H: 'help', m: 'mute', M: 'mute',
  },
  result: { Enter: 'confirm', ' ': 'confirm', t: 'title', T: 'title', m: 'mute', M: 'mute' },
};

/**
 * Listen on `root` for clicks and on the window for keys. `screen()` names the screen in front
 * (help counts as a screen while open); `onAction(name, detail)` receives every action.
 */
export function bindInput(root, screen, onAction) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    onAction(target.dataset.action, { index: Number(target.dataset.index), key: target.dataset.key, source: 'mouse' });
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const current = screen();
    if (/^[1-9]$/.test(event.key) && (current === 'table' || current === 'result')) {
      event.preventDefault();
      onAction(current === 'table' ? 'select' : 'reward', { index: Number(event.key) - 1, source: 'key' });
      return;
    }
    const action = KEYMAP[current]?.[event.key];
    if (action) {
      event.preventDefault();
      onAction(action, { source: 'key' });
    }
  });
}
