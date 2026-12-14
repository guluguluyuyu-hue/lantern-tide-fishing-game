// Coins, creel, bait stock and the harbour shop: selling the day's catch, buying bait,
// upgrading the rod. Pure state transitions — the renderer only reads the result.
import { BAITS, CREEL_CAPACITY, RODS } from './config.js';

export function creelWorth(state) {
  return state.creel.reduce((sum, entry) => sum + entry.value, 0);
}

export function creelFull(state) {
  return state.creel.length >= CREEL_CAPACITY;
}

/** Add a landed catch to the creel and the day's tallies. Returns its 1-based count. */
export function recordCatch(state, caught) {
  state.creel.push(caught);
  state.stats.caught += 1;
  if (!state.bestCatch || caught.value > state.bestCatch.value) state.bestCatch = caught;
  return state.creel.length;
}

/** Sell everything in the creel at the harbour stall. Returns coins earned (0 if empty). */
export function sellCreel(state) {
  const earned = creelWorth(state);
  if (earned === 0) return 0;
  state.coins += earned;
  state.earnedToday += earned;
  state.earnedAllTime += earned;
  state.creel = [];
  return earned;
}

/** Buy one bait (a pack of worms, or a replacement glow lure). Crumb is always free. */
export function buyBait(state, baitId) {
  const bait = BAITS.find((b) => b.id === baitId);
  if (!bait || bait.price === 0 || state.coins < bait.price) return false;
  state.coins -= bait.price;
  state.baitStock[baitId] += baitId === 'worm' ? 5 : 1;
  return true;
}

/** Buy the next rod tier, if there is one and the coins cover it. */
export function buyRod(state) {
  const next = RODS[state.rodTier + 1];
  if (!next || state.coins < next.price) return false;
  state.coins -= next.price;
  state.rodTier += 1;
  return true;
}

/** Can this bait be cast right now? (Crumb never runs out; a glow lure must be owned.) */
export function baitAvailable(state, baitId) {
  return baitId === 'crumb' || state.baitStock[baitId] > 0;
}

/**
 * Spend bait on a cast/hook outcome: worms are eaten once a fish commits;
 * a glow lure is only lost when the line snaps.
 */
export function consumeBait(state, baitId, outcome) {
  if (baitId === 'worm' && (outcome === 'hooked' || outcome === 'stolen')) {
    state.baitStock.worm = Math.max(0, state.baitStock.worm - 1);
  }
  if (baitId === 'glow' && outcome === 'snapped') {
    state.baitStock.glow = Math.max(0, state.baitStock.glow - 1);
    if (state.baitStock.glow === 0 && BAITS[state.baitIndex].id === 'glow') state.baitIndex = 0;
  }
}
