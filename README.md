# makefun-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dexingouyang-cmd/makefun-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/dexingouyang-cmd/makefun-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumble Yard — an original 2D physics sandbox (vanilla JS, no libraries, no network). 9 tools (Sand, Water, Ball, Box, Plank, Wheel, Bomb, Grab, Erase), 5 scene presets, gravity/wind controls, pause/clear, 3 gold stars (+50 each) and a golden cup (+25) as the goal. A custom Verlet engine: points, distance constraints, spatial-hash particle collisions, and face collisions so crates and planks rest on faces.

Bounty: https://make.fun/bounty/best-physics-sandbox-game-20261129-0300
Slug: `best-physics-sandbox-game-20261129-0300` — $100, 50 places. Deadline: 2026-11-30 11:00 Beijing time (2026-11-30T03:00:00Z).

## Run it

```sh
node serve.ts
```

Open `game/index.html` in a desktop browser (or serve the folder with any static server, e.g. `node serve.ts` → http://localhost:8080). No network, no build step.

## How to play

- **Tools (toolbar, keys 1–9):** Sand, Water, Ball, Box, Plank, Wheel, Bomb, Grab, Erase. Drag in the yard to pour or place; drag with Grab to throw things around.
- **Scenes (bottom strip):** Tower, Bridge, Dominoes, Racer, Full yard.
- **Goal:** knock all 3 gold stars loose (+50 each) or land a ball in the golden cup (+25). Best score is kept in the browser.
- **Other keys:** G gravity, W wind, P pause, C clear, R reset the full yard, M mute. Sound is synthesized with WebAudio — no audio files.

## Screenshots

`?shot=start|play|end&seed=N` stages a deterministic scene (fresh yard / tower mid-collapse after a scripted blast / aftermath) and sets `window.__shotReady` when painted. The three JPEGs in `screenshots/` are real renders of this code.

## Entry

`main.ts` (Node 22+, standard library only) copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json` with the kit's vendored `vendor/makefun-game.ts`, unchanged.

License: MIT (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=aanw1ghj&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
