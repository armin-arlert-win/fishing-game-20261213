# Tidebound — Dawn to Dusk on the Kelp Coast

[![Tidebound](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/armin-arlert-win/fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/armin-arlert-win/fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A complete fishing game for the [best fishing game bounty on make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200). One day on the Kelp Coast, dawn to nightfall: three fishing spots, four times of day, ten original fish species, gear that changes the cast, and a fight that needs reading, not mashing.

## How to play

- **Cast:** hold mouse or Space to charge the power meter, release to throw the line. Aim farther with a stronger cast.
- **Spots:** press 1 (Old Pier), 2 (Kelp Beds) or 3 (Deep Drop), or click the tabs. Deeper spots hold rarer fish.
- **Bite:** when the bobber dips and the "!" appears, press mouse or Space to hook — too slow and the fish leaves.
- **Fight:** hold to reel, let go for slack. Keep the tension needle in the green: red too long snaps the line, slack too long and the fish escapes. The fish runs, dives and jumps while you wear it down.
- **Gear:** R cycles rods, B cycles bait. Better rods cast farther and hold heavier fish; bait tilts which species bite. The Glow Lure shines at night.
- **The day:** each catch hurries the clock. At nightfall the market stall buys your catch — the log shows every fish and the day's worth — and you can spend coins on better gear before the next day. M mutes the sound.

## What makes it a fishing game

- **Water, a line, a fish on the end of it:** animated water, a sagging line that pulls taut in a fight, and the fish drawn by species under the surface, jumping when it runs.
- **A catch that is counted:** every catch lands in the log with its name, weight and coin value, and the day's worth total runs in the HUD and the summary.
- **A log and a shop:** the catch log and the day's worth sit on the right of the screen while you fish; at nightfall the market stall sells rods, bait and a Lucky Sun Hat.
- **Depth:** spots and times matter (the Sunscale Carp bites only at dawn off the Old Pier; lanternfish only at night in the Deep Drop), gear changes the cast, and the catch needs reading the tension meter.
- **Feel:** the bite reads in the frame, the rod bends with the tension, and a catch lands with a fanfare and a splash.
- **Sound:** all audio is synthesised with WebAudio — surf, splash, bite plip, reel clicks, catch fanfare. No audio files, no network.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Hand it in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## File layout

- `game/index.html` — the page: canvas, status line, module script.
- `game/src/main.js` — boot, the fixed-step loop, screens, input routing.
- `game/src/config.js` — tuning numbers, palette, the four times of day.
- `game/src/random.js` — seeded RNG and weighted picks.
- `game/src/fish.js` — the ten species: spot, time, depth, weight, value, fight, shape.
- `game/src/spots.js` — the three spots, the rods, the baits, the shop.
- `game/src/world.js` — the day: clock, economy, log, shop, screen flow.
- `game/src/cast.js` — cast power and the fight: tension, runs, snap, escape, landing.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — synthesised sounds (WebAudio, no files).
- `game/src/render.js` — all drawing: sky, water, pier, angler, fish, HUD, log, shop.
- `game/src/shots.js` — deterministic screenshot scenes that play the real rules.
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged.
- `shots.json` — the four screenshot scenes.

## License

MIT — see `LICENSE`.

---

Built for the [best fishing game bounty on make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200).
