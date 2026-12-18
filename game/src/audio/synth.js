// Every sound in the game, synthesised with WebAudio on the spot: no audio files. The context is
// created on the first user gesture, and a mute switch silences it all.

let context = null;
let muted = false;

/** Mute or unmute every sound. */
export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create (or resume) the audio context; call from a user gesture. */
export function unlockAudio() {
  try {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      context = new AudioContextClass();
    }
    if (context.state === 'suspended') context.resume();
  } catch {
    context = null;
  }
}

/** One enveloped oscillator note. */
function tone(frequency, { start = 0, duration = 0.15, type = 'triangle', gain = 0.18, slide = 0 } = {}) {
  if (!context || muted) return;
  const time = context.currentTime + start;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, time);
  if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), time + duration);
  envelope.gain.setValueAtTime(0.0001, time);
  envelope.gain.exponentialRampToValueAtTime(gain, time + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + duration + 0.02);
}

/** A short burst of filtered noise (card swishes, hits). */
function noise({ start = 0, duration = 0.12, gain = 0.2, frequency = 1800 } = {}) {
  if (!context || muted) return;
  const time = context.currentTime + start;
  const length = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  const envelope = context.createGain();
  envelope.gain.value = gain;
  source.connect(filter).connect(envelope).connect(context.destination);
  source.start(time);
}

const SOUNDS = {
  deal: () => noise({ duration: 0.08, gain: 0.12, frequency: 2600 }),
  select: () => tone(660, { duration: 0.06, gain: 0.07 }),
  play: () => { noise({ duration: 0.1, gain: 0.16, frequency: 1500 }); tone(392, { start: 0.04, duration: 0.12, gain: 0.1 }); },
  hit: () => { noise({ duration: 0.16, gain: 0.3, frequency: 500 }); tone(140, { duration: 0.2, type: 'sawtooth', gain: 0.12, slide: -60 }); },
  hurt: () => { noise({ duration: 0.2, gain: 0.32, frequency: 380 }); tone(110, { duration: 0.3, type: 'square', gain: 0.1, slide: -50 }); },
  block: () => tone(220, { duration: 0.18, type: 'square', gain: 0.08, slide: 40 }),
  heal: () => { tone(523, { duration: 0.14 }); tone(784, { start: 0.08, duration: 0.2 }); },
  burn: () => noise({ duration: 0.35, gain: 0.14, frequency: 900 }),
  chain: () => { tone(784, { duration: 0.09, gain: 0.1 }); tone(1047, { start: 0.06, duration: 0.14, gain: 0.1 }); },
  turn: () => tone(330, { duration: 0.22, type: 'sine', gain: 0.12 }),
  win: () => [523, 659, 784, 1047, 1319].forEach((frequency, index) => tone(frequency, { start: index * 0.11, duration: 0.35, gain: 0.14 })),
  lose: () => [392, 330, 262, 196].forEach((frequency, index) => tone(frequency, { start: index * 0.18, duration: 0.45, type: 'sine', gain: 0.14 })),
  click: () => tone(880, { duration: 0.04, gain: 0.06 }),
};

/** Play a named sound (deal, select, play, hit, hurt, block, heal, burn, chain, turn, win, lose, click). */
export function playSound(name) {
  try {
    SOUNDS[name]?.();
  } catch {
    // Sound is decoration: never let it break a turn.
  }
}
