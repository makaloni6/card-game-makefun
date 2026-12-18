// A small seeded random source (mulberry32), so a match can be replayed from its seed and the
// screenshot scenes always land on the same frame.

export class SeededRandom {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  /** A float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** An integer in [0, n). */
  int(n) {
    return Math.floor(this.next() * n);
  }

  /** Shuffle an array in place (Fisher–Yates) and return it. */
  shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swap = this.int(index + 1);
      [items[index], items[swap]] = [items[swap], items[index]];
    }
    return items;
  }
}

/** A seed from the clock, for ordinary play. */
export function freshSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
