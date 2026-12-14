// Lantern Tide — every tunable number and catalogue in one place: the field, the day,
// the spots, baits and rods you can choose between, and the fish that live in the bay.
// All names, species and prices are original to this game.

export const FIELD = { width: 1280, height: 720, waterY: 432, pierEdgeX: 352, deckY: 420 };
export const STEP = 1 / 60;

// One fishing day: 06:00 to 21:00 on the harbour clock, five real minutes at the rod.
export const DAY = { startMinute: 360, endMinute: 1260, realSeconds: 300, goalCoins: 400 };
export const CREEL_CAPACITY = 12;
export const START_COINS = 40;

export const SPOTS = [
  {
    id: 'pier', name: 'Lantern Pier', key: '1',
    blurb: 'Shallow water under the lamps. Small fish, quick bites, the odd surprise at dusk.',
    depthRange: [36, 150], waterTint: '#1d5f74', deepTint: '#0d3348',
  },
  {
    id: 'marsh', name: 'Reed Marsh', key: '2',
    blurb: 'Weedy and quiet. Whiskered things nose around the roots; mid-depth is king.',
    depthRange: [60, 200], waterTint: '#1c6650', deepTint: '#0b3a30',
  },
  {
    id: 'channel', name: 'Deep Channel', key: '3',
    blurb: 'The dark gut of the bay. Cast far, sink deep, hold on tight.',
    depthRange: [110, 248], waterTint: '#174a73', deepTint: '#071f3d',
  },
];

export const BAITS = [
  {
    id: 'crumb', name: 'Crumb Ball', price: 0, reusable: true, biteSpeed: 1.0,
    blurb: 'Free forever. Honest food for honest small fish.',
  },
  {
    id: 'worm', name: 'Brine Worm', price: 3, reusable: false, biteSpeed: 0.72,
    blurb: 'One per cast. Everything with whiskers or teeth notices sooner.',
  },
  {
    id: 'glow', name: 'Glow Lure', price: 14, reusable: true, biteSpeed: 0.85,
    blurb: 'Reusable until the line snaps. At dusk it calls the shining ones.',
  },
];

export const RODS = [
  { name: 'Bamboo Rod', price: 0, reelRate: 0.105, tensionCap: 1.0, castPower: 1.0,
    blurb: 'Bends like a reed, forgives like a friend.' },
  { name: 'Copperbound Rod', price: 120, reelRate: 0.135, tensionCap: 1.18, castPower: 1.12,
    blurb: 'Copper rings, steadier drag, longer casts.' },
  { name: 'Lanternwood Rod', price: 340, reelRate: 0.165, tensionCap: 1.38, castPower: 1.26,
    blurb: 'Carved from the old lighthouse stair. It hums near big fish.' },
];

// rarity 1 (everyday) .. 5 (legendary). spots/times/baits are attraction multipliers;
// depthPref/distPref are the bait depth (px under the bobber) and cast distance (0..1)
// the species likes best. fight scales how hard it pulls during the reel-in.
export const SPECIES = [
  { id: 'sprat', name: 'Cinder Sprat', rarity: 1, minKg: 0.08, maxKg: 0.4, coinsPerKg: 26,
    spots: [1.4, 1.0, 0.5], times: { dawn: 1.2, day: 1.2, dusk: 0.9, night: 0.5 },
    baits: { crumb: 1.5, worm: 1.0, glow: 0.5 }, depthPref: [30, 90], distPref: [0.05, 0.45],
    fight: 0.45, pattern: 'plain', body: '#8fb6c9', belly: '#e8f2f0', fin: '#5d8aa3', accent: '#3d6a82',
    blurb: 'A pocketful of silver. The pier cats have opinions about these.' },
  { id: 'dace', name: 'Copperfin Dace', rarity: 1, minKg: 0.2, maxKg: 0.9, coinsPerKg: 34,
    spots: [1.2, 1.1, 0.7], times: { dawn: 1.1, day: 1.25, dusk: 1.0, night: 0.5 },
    baits: { crumb: 1.3, worm: 1.2, glow: 0.6 }, depthPref: [50, 130], distPref: [0.15, 0.6],
    fight: 0.6, pattern: 'stripes', body: '#c98a4b', belly: '#f3ddba', fin: '#a86a34', accent: '#7c4c22',
    blurb: 'Copper sides, quick temper, decent soup.' },
  { id: 'perch', name: 'Glasswing Perch', rarity: 2, minKg: 0.4, maxKg: 1.6, coinsPerKg: 52,
    spots: [1.0, 1.3, 0.8], times: { dawn: 1.3, day: 1.0, dusk: 1.15, night: 0.6 },
    baits: { crumb: 0.8, worm: 1.5, glow: 0.9 }, depthPref: [70, 160], distPref: [0.25, 0.7],
    fight: 0.85, pattern: 'stripes', body: '#5fae8f', belly: '#dff0d8', fin: '#cfe8ef', accent: '#2e6b52',
    blurb: 'Its fins catch the light like bottle glass.' },
  { id: 'whisker', name: 'Mudwhisker', rarity: 2, minKg: 0.8, maxKg: 3.2, coinsPerKg: 44,
    spots: [0.6, 1.6, 0.9], times: { dawn: 0.9, day: 0.8, dusk: 1.3, night: 1.4 },
    baits: { crumb: 0.5, worm: 1.8, glow: 0.7 }, depthPref: [130, 230], distPref: [0.3, 0.8],
    fight: 1.05, pattern: 'whiskers', body: '#6b7a5e', belly: '#cfd3b8', fin: '#4c5a42', accent: '#39452f',
    blurb: 'All whiskers and patience. Tastes better than it looks.' },
  { id: 'eel', name: 'Lantern Eel', rarity: 3, minKg: 0.5, maxKg: 2.0, coinsPerKg: 88,
    spots: [1.1, 0.9, 1.1], times: { dawn: 0.6, day: 0.45, dusk: 1.6, night: 1.8 },
    baits: { crumb: 0.4, worm: 1.1, glow: 1.9 }, depthPref: [90, 200], distPref: [0.35, 0.85],
    fight: 1.15, pattern: 'long', body: '#3f7d8c', belly: '#bfe6dd', fin: '#2c5a66', accent: '#ffd97a',
    blurb: 'A ribbon of dusk with a lit tail. Handle with wet hands.' },
  { id: 'koi', name: 'Ember Koi', rarity: 3, minKg: 0.9, maxKg: 3.4, coinsPerKg: 96,
    spots: [1.3, 1.0, 0.6], times: { dawn: 1.4, day: 0.9, dusk: 1.5, night: 0.7 },
    baits: { crumb: 1.1, worm: 1.0, glow: 1.3 }, depthPref: [50, 140], distPref: [0.2, 0.65],
    fight: 1.0, pattern: 'spots', body: '#e8e2d4', belly: '#faf6ea', fin: '#e2703a', accent: '#d94f26',
    blurb: 'White and ember-red. The harbourmaster pays well and asks no questions.' },
  { id: 'carp', name: 'Moonmirror Carp', rarity: 4, minKg: 1.6, maxKg: 5.5, coinsPerKg: 110,
    spots: [0.7, 1.2, 1.0], times: { dawn: 1.0, day: 0.6, dusk: 1.3, night: 1.7 },
    baits: { crumb: 0.9, worm: 1.2, glow: 1.5 }, depthPref: [110, 220], distPref: [0.45, 0.95],
    fight: 1.35, pattern: 'spots', body: '#a9b8cc', belly: '#eef2f8', fin: '#7e93ad', accent: '#5a718c',
    blurb: 'Scales like a dropped mirror. It has seen many hooks.' },
  { id: 'stormjaw', name: 'Stormjaw', rarity: 4, minKg: 2.2, maxKg: 7.5, coinsPerKg: 126,
    spots: [0.35, 0.6, 1.7], times: { dawn: 1.1, day: 0.9, dusk: 1.2, night: 1.0 },
    baits: { crumb: 0.3, worm: 1.5, glow: 1.1 }, depthPref: [150, 250], distPref: [0.55, 1.0],
    fight: 1.7, pattern: 'stripes', body: '#4a5f7d', belly: '#c9d6e4', fin: '#33465e', accent: '#f2c14e',
    blurb: 'Deep-channel muscle with a jaw like a gate. Mind the surge.' },
  { id: 'golden', name: 'Golden Lanternfish', rarity: 5, minKg: 0.6, maxKg: 1.8, coinsPerKg: 420,
    spots: [1.0, 0.7, 1.2], times: { dawn: 0.5, day: 0.25, dusk: 1.5, night: 2.2 },
    baits: { crumb: 0.2, worm: 0.6, glow: 2.6 }, depthPref: [80, 190], distPref: [0.4, 0.9],
    fight: 1.25, pattern: 'glow', body: '#f2c14e', belly: '#fff0c4', fin: '#e09a2b', accent: '#fff7d6',
    blurb: 'It carries its own light. One of these pays for the festival.' },
];

// Not fish, but the bay gives what it gives. Counted in the creel like everything else.
export const JUNK = [
  { id: 'boot', name: 'Old Boot', rarity: 1, minKg: 0.4, maxKg: 0.4, coinsPerKg: 5,
    pattern: 'junk', body: '#7a5c42', belly: '#7a5c42', fin: '#5d4630', accent: '#4a3826', fight: 0.3,
    blurb: 'Left foot. The bay keeps the right one for luck.' },
  { id: 'tinlantern', name: 'Drowned Tin Lantern', rarity: 2, minKg: 0.9, maxKg: 0.9, coinsPerKg: 22,
    pattern: 'junk', body: '#8c8f7a', belly: '#8c8f7a', fin: '#6a6d58', accent: '#ffd97a', fight: 0.35,
    blurb: 'Still faintly warm. Nobody at the harbour claims it.' },
];

export const RARITY_NAMES = ['', 'Everyday', 'Uncommon', 'Rare', 'Very rare', 'Legendary'];
export const BEST_KEY = 'lantern-tide-best-day';
