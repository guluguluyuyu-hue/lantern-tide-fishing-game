// Who bites, and how big: species attraction from spot, time of day, bait, bait depth
// and cast distance; the catch roll (weight, length, coin value); and the ambient fish
// that cruise the bay so the water is never empty.
import { FIELD, JUNK, SPECIES } from './config.js';

/** Which part of the day the harbour clock is in; species and sky both key off this. */
export function timeBucket(clockMinute) {
  if (clockMinute < 480) return 'dawn';      // 06:00-08:00
  if (clockMinute < 990) return 'day';       // 08:00-16:30
  if (clockMinute < 1140) return 'dusk';     // 16:30-19:00
  return 'night';                            // 19:00-21:00
}

export function formatClock(clockMinute) {
  const m = Math.floor(clockMinute);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 1 inside the preferred band, fading to 0.25 far outside it. */
function bandMatch(value, band) {
  if (value >= band[0] && value <= band[1]) return 1;
  const outside = value < band[0] ? band[0] - value : value - band[1];
  const scale = Math.max(1, band[1] - band[0]);
  return Math.max(0.25, 1 - (outside / scale) * 0.75);
}

/**
 * How strongly one species wants this exact bait right now. Rarity sets the base odds;
 * spot, time, bait, depth and distance bend them — choices the player makes on purpose.
 */
export function attraction(species, context) {
  const base = [0, 100, 46, 20, 8.5, 2.6][species.rarity];
  return base
    * species.spots[context.spotIndex]
    * species.times[context.bucket]
    * species.baits[context.baitId]
    * bandMatch(context.depth, species.depthPref)
    * bandMatch(context.distance, species.distPref);
}

/** Roll what is on the hook: usually a fish the context attracts, sometimes bay junk. */
export function rollCatch(random, context) {
  if (random.chance(0.055)) {
    const junk = random.pick(JUNK);
    return makeCatch(random, junk, context);
  }
  const weights = SPECIES.map((species) => attraction(species, context));
  return makeCatch(random, random.weighted(SPECIES, weights), context);
}

/** A concrete catch: species plus its rolled weight, length and coin value. */
export function makeCatch(random, species, context) {
  // Weight leans small; a perfect depth+distance match fattens the roll a little.
  const match = species.depthPref
    ? bandMatch(context.depth, species.depthPref) * bandMatch(context.distance, species.distPref)
    : 0.5; // junk has no preferences; the bay just hands it over
  const t = Math.pow(random.next(), 1.55 - match * 0.45);
  const kg = species.minKg + (species.maxKg - species.minKg) * t;
  const lengthCm = Math.round(14 + Math.cbrt(kg) * 26 + random.range(-2, 2));
  const value = Math.max(1, Math.round(kg * species.coinsPerKg * (0.9 + match * 0.25)));
  return {
    speciesId: species.id, name: species.name, rarity: species.rarity, pattern: species.pattern,
    colors: { body: species.body, belly: species.belly, fin: species.fin, accent: species.accent },
    kg: Math.round(kg * 100) / 100, lengthCm, value,
    fight: species.fight * (0.75 + (kg / species.maxKg) * 0.6),
    blurb: species.blurb, when: formatClock(context.clockMinute),
  };
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) ?? JUNK.find((s) => s.id === id);
}

/** A cruising background fish, drawn from what this spot actually holds. */
export function spawnAmbientFish(random, spotIndex, bucket) {
  const context = { spotIndex, bucket, baitId: 'crumb', depth: 120, distance: 0.5, clockMinute: 720 };
  const species = random.weighted(SPECIES, SPECIES.map((s) => attraction(s, context)));
  const dir = random.chance(0.5) ? 1 : -1;
  return {
    species, dir,
    x: dir > 0 ? random.range(380, 700) : random.range(800, 1240),
    y: FIELD.waterY + random.range(50, 235),
    speed: random.range(14, 34) * (species.pattern === 'long' ? 0.8 : 1),
    size: 0.55 + Math.cbrt((species.minKg + species.maxKg) / 2) * 0.5,
    phase: random.range(0, Math.PI * 2),
    interested: false,
  };
}

/** Ambient fish drift, turn at the bay edges, and one may nose toward the bait. */
export function updateAmbientFish(fish, dt, baitPoint) {
  for (const f of fish) {
    f.phase += dt * (2.2 + f.speed * 0.05);
    if (f.interested && baitPoint) {
      const dx = baitPoint.x - f.x;
      const dy = baitPoint.y - f.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = Math.min(95, 26 + dist * 0.55);
      if (dist > 34) {
        f.x += (dx / dist) * speed * dt;
        f.y += (dy / dist) * speed * dt;
      } else {
        // Hover and inspect: small circling around the bait.
        f.x += Math.cos(f.phase * 1.7) * 16 * dt;
        f.y += Math.sin(f.phase * 2.3) * 10 * dt;
      }
      f.dir = dx >= 0 ? 1 : -1;
    } else {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(f.phase * 0.9) * 7 * dt;
      if (f.x > 1252) f.dir = -1;
      if (f.x < 372) f.dir = 1;
      f.y = Math.max(FIELD.waterY + 34, Math.min(FIELD.height - 36, f.y));
    }
  }
}
