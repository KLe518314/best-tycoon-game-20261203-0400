// Seeded random numbers (mulberry32). The whole game runs off one Rng
// instance so a staged shot with a fixed seed renders identically
// every time. No Math.random anywhere in the game code.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) {
    this.next = mulberry32(seed);
  }

  // Float in [0, 1).
  float() {
    return this.next();
  }

  // Float in [lo, hi).
  range(lo, hi) {
    return lo + this.next() * (hi - lo);
  }

  // Integer in [lo, hi] inclusive.
  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  // Random element of an array.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  // True with probability p.
  chance(p) {
    return this.next() < p;
  }

  // Random element that is not `not`.
  pickNot(list, not) {
    if (list.length < 2) return list[0];
    let v = this.pick(list);
    while (v === not) v = this.pick(list);
    return v;
  }
}
