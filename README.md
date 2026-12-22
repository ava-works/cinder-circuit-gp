[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ava-works/cinder-circuit-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ava-works/cinder-circuit-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Built for the [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600) bounty on make.fun.

# Cinder Circuit GP — 16 Tracks · 12 Racers · 10 Items · 4 Cups · 5 Modes

*Drift the ember line. Steal the last lap.*

A complete original kart racer for desktop Chrome: twelve racers with distinct
stats and colours, sixteen themed circuits in four championship cups, ten
pickup items with a comeback-weighted roll, drift-charged boosts, homing
seekers, dirt shortcuts on every track, and five modes — Grand Prix, Quick
Race, Time Trial, Spark Battle and Elimination.

## Play

Serve `game/` with any static server, or from the repo root:

```
node serve.ts
```

then open http://localhost:8080. No network requests; everything is drawn and
synthesised in code (canvas + WebAudio, no assets).

- **Drive:** WASD / arrow keys, or hold the mouse to steer toward the pointer
- **Drift:** hold SHIFT while steering; release a charged drift for boost
  (blue flame, then orange)
- **Item:** SPACE or E after driving through a ? box
- **Pause / mute:** P / M

## What's inside

- `game/src/data.js` — the catalogue: 16 tracks, 12 racers, 10 items, 4 cups, 5 modes
- `game/src/track.js` — Catmull-Rom circuit geometry, surfaces, grid, shortcuts
- `game/src/karts.js` — kart physics, AI drivers, item system (pure simulation)
- `game/src/render.js` — themed circuits, karts, HUD, minimap, standings
- `game/src/menus.js` — title, mode/cup/track/racer select, results, cup final
- `game/src/audio.js` — synthesised engine, drift, item and music voices
- `game/src/main.js` — race direction, modes, input, main loop
- `tools/verify.mjs` — headless proof: a full 12-kart AI field laps every
  circuit with the exact browser physics; item economy sampled for comeback shape

```
node tools/verify.mjs
```

## Hand-in

The program writes `/output/game`, `/output/screenshots` and
`/output/dossier.json` (via the kit's vendored `buildDossier`).

**To reproduce:** `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

**Deliverables:** `main.ts`, `game/` (static, offline), `screenshots/` (4 real
renders), `vendor/makefun-game.ts` (kit copy, unmodified), `LICENSE`.
