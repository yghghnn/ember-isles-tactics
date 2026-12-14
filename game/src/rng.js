// Seeded random number generator for Ember Isles Tactics.
// A mulberry32 generator keeps every battle reproducible from its seed,
// which the screenshot scenes and the self-test rely on.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    chance(percent) {
      return this.next() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
