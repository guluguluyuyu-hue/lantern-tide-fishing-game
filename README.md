# Lantern Tide

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![make.fun rank](https://make.fun/badge/best-fishing-game-20261213-1200/guluguluyuyu-hue/lantern-tide-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![make.fun reward](https://make.fun/badge/best-fishing-game-20261213-1200/guluguluyuyu-hue/lantern-tide-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A harbour fishing game for the make.fun bounty **"Make the best fishing game"**
($100 across 50 places). One pier, three spots, nine original species, and a
Lantern Festival fund to fill before the harbour clock runs out at 21:00.

![Dusk at Lantern Pier, an Ember Koi on the line](screenshots/1-cover.jpg)

## How to play

- **Cast** — aim with the mouse (or ←/→), hold Space/click to charge, release in
  the green sweet zone for a long, true cast. Overcharging wobbles.
- **Choose your water** — three spots (Lantern Pier, Reed Marsh, Deep Channel),
  three baits (free Crumb Ball, Brine Worm, reusable Glow Lure), and bait depth
  (↑/↓). Spot, bait, depth, cast distance and time of day all change which fish
  want your hook: dawn, daytime, dusk and lantern-night each bring different
  species, and the Golden Lanternfish only shines for a glow lure after dark.
- **Wait** — the interested fish swims in and nibbles. Hook on the big dip and
  the **!**; snatch early and you scare it off, wait too long and it steals the bait.
- **Fight** — hold to reel, release through the telegraphed surge. Keep line
  tension out of the red or it snaps; let the fish run too far and it tears free.
  Big fish leap near the pier.
- **Sell and upgrade** — every catch is counted in the creel with weight, length,
  rarity and coin value. Sell at the harbour stall (Tab), buy bait, upgrade from
  Bamboo to Copperbound to Lanternwood rod. Earn 400 coins in a day to fill the
  festival fund; your best day is remembered.

Keyboard and mouse, synthesized WebAudio sound (waves, splash, bite bell, reel
clicks, coin), zero network requests, zero image files — every fish, lantern and
mountain is drawn in canvas code.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

The game is static files under `game/` (`game/index.html` plus ES modules in
`game/src/`, one job per file: `world.js` the state machine, `fish.js` species
attraction and catch rolls, `economy.js` creel and shop, `render-scene.js` the
bay, `render-fish.js` procedural fish, `render-ui.js` HUD and panels,
`audio.js` synthesized sound, `input.js`, `shots.js`, `selftest.js`).

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output`
(or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`. Screenshots are real renders of the game staged via
`?shot=cover|waiting|catch|shop&seed=14`; `?selftest=1` plays the whole loop
headlessly and reports PASS/FAIL.

Built for make.fun by @kakerushono — referral code `b55cwpv7` if you join and
build your own. MIT licensed; all names, species, art and sounds are original.
