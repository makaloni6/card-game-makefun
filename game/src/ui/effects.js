// The motion layer over the table: cards sliding from hand to felt (FLIP), damage and heal
// numbers rising, hits shaking the struck side, and lanterns and confetti for a win.

const fxLayer = () => document.getElementById('fx-layer');
const stage = () => document.getElementById('stage');

/** The stage scale the page applies, so screen rectangles map back to stage pixels. */
function stageScale() {
  const rect = stage().getBoundingClientRect();
  return rect.width / stage().offsetWidth || 1;
}

/** An element's rectangle in stage pixels. */
export function stageRect(element) {
  const base = stage().getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const scale = stageScale();
  return { left: (rect.left - base.left) / scale, top: (rect.top - base.top) / scale, width: rect.width / scale, height: rect.height / scale };
}

/** Slide an element from where `fromRect` was to where it now sits (a FLIP), ending with a snap. */
export function slideFrom(element, fromRect, duration = 380) {
  if (!element || !fromRect) return;
  const to = stageRect(element);
  const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
  const dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
  const scale = fromRect.width / to.width;
  element.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(-6deg)`, offset: 0 },
    { transform: 'translate(0, -14px) scale(1.12) rotate(2deg)', offset: 0.75 },
    { transform: 'none', offset: 1 },
  ], { duration, easing: 'cubic-bezier(.2,.8,.3,1)' });
}

/**
 * A number that rises and fades over `anchor` (an element). `persist` leaves it standing
 * mid-rise (used by the screenshot scenes to show a hit as it lands).
 */
export function floatNumber(anchor, text, color, { persist = false, size = 46 } = {}) {
  if (!anchor) return null;
  const rect = stageRect(anchor);
  const node = document.createElement('div');
  node.className = `float-number${persist ? ' persist' : ''}`;
  node.textContent = text;
  node.style.left = `${rect.left + rect.width / 2}px`;
  node.style.top = `${rect.top + rect.height / 2}px`;
  node.style.color = color;
  node.style.fontSize = `${size}px`;
  fxLayer().appendChild(node);
  if (!persist) setTimeout(() => node.remove(), 1300);
  return node;
}

/** Shake an element for a heavy hit. */
export function shake(element) {
  element?.animate([
    { transform: 'translateX(0)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' },
    { transform: 'translateX(-5px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' },
  ], { duration: 380, easing: 'ease-out' });
}

/** A red flash across the stage when the player is hit hard. */
export function flashStage(color = 'rgba(255,40,40,.28)') {
  const node = document.createElement('div');
  node.className = 'stage-flash';
  node.style.background = color;
  fxLayer().appendChild(node);
  setTimeout(() => node.remove(), 500);
}

/** Paper lanterns and confetti drifting over a container (the victory screen). */
export function celebrate(container, { count = 46, seed = 7 } = {}) {
  let state = seed;
  const rand = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  const colors = ['#ffcf5a', '#ff6a3d', '#3aa0ff', '#4fd16a', '#fff1c4'];
  const pieces = [];
  for (let index = 0; index < count; index += 1) {
    const lantern = index % 5 === 0;
    const left = (rand() * 100).toFixed(1);
    const delay = (-rand() * 6).toFixed(2);
    const duration = (5 + rand() * 5).toFixed(2);
    if (lantern) {
      pieces.push(`<span class="sky-lantern" style="left:${left}%;animation-delay:${delay}s;animation-duration:${(Number(duration) + 4).toFixed(2)}s"></span>`);
    } else {
      pieces.push(`<span class="confetti" style="left:${left}%;background:${colors[index % colors.length]};animation-delay:${delay}s;animation-duration:${duration}s;--spin:${Math.floor(rand() * 720 - 360)}deg"></span>`);
    }
  }
  const layer = document.createElement('div');
  layer.className = 'celebration';
  layer.innerHTML = pieces.join('');
  container.appendChild(layer);
  return layer;
}
