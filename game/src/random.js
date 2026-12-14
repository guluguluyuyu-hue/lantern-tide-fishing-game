// A tiny seeded random source (mulberry32) so screenshot scenes and the self-test
// replay the same bay every time, while a real visit seeds from the clock.

export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(lo, hi) { return lo + next() * (hi - lo); },
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
    /** Weighted pick: items paired with non-negative weights. */
    weighted(items, weights) {
      let total = 0;
      for (const w of weights) total += Math.max(0, w);
      if (total <= 0) return items[0];
      let roll = next() * total;
      for (let i = 0; i < items.length; i += 1) {
        roll -= Math.max(0, weights[i]);
        if (roll <= 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
}
