# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/wildzanboboboi-max/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/wildzanboboboi-max/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Emberline GP — the Ashfall Kart Cup.** Eight karts, three laps, one lantern-lit circuit of pines and ember rocks. You start fifth on the grid behind Bara, Sinta, Kala and Rimba, and every system is built for the chase: drift through corners holding Shift and release for a boost (blue sparks, then gold), grab the glowing item boxes — trailing karts draw stronger items, so comebacks are real — and spend them with intent: a Chili Boost for the straight, a Coconut Guard that blocks exactly one hit, an Oil Slick for whoever is tailing you, an Ember Shell fired straight ahead, and the rare Solar Flare that makes you untouchable and fast. Blue chevron pads boost the racing line, grass is a swamp, and the dirt chord in the north-east cuts the loop — loose and slow without a boost, a winning line with one. Rivals race their own lines, defend with guards, drop slicks when chased and fire shells when you are ahead of them; hits spin you exactly once. The HUD keeps position, lap counter, race and best-lap times, speed, drift charge, your held item and a live minimap in view, and the finish brings full standings. Original names, art and synthesised sounds; canvas 2D, keyboard + mouse, no network, no libraries.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Drive with WASD or arrows, drift with Shift, use items with E or a click. Pause P, restart R, mute M.

Hand in / verify the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — the page shell
- `game/src/track.js` — the Ashfall circuit spline, surfaces, item rows, boost pads, dirt shortcut, decor
- `game/src/karts.js` — the eight karts, drift physics, rival AI, laps and positions
- `game/src/items.js` — item table weighted by race position, slicks and ember shells
- `game/src/render.js` — circuit, karts, item icons, HUD, minimap, title/countdown/finish screens
- `game/src/audio.js` — synthesised engine, countdown, pickups, boosts and finish jingle
- `game/src/main.js` — input, item use, pickups and hazards, race flow, screenshot poses
- `main.ts` — copies `game/` and `screenshots/` to the output and writes the dossier
- `screenshots/` — four real renders: grid, pack mid-race, drift boost, finish standings
