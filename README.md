# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AuruumAshcroft/physics-sandbox-game-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AuruumAshcroft/physics-sandbox-game-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game for the [make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). No build step, no network: open `game/index.html` in a desktop browser and play.

## How to play

Pick a part from the toolbar (or keys **1–7**), then click to drop it or drag to
size a beam or rope. **Grab** (G) drags live parts around; **Erase** (X) removes
them and refunds the cost. **Space** pauses, **R** restarts the challenge,
**B** drops a wrecking ball, **M** mutes.

- **TOPPLE** — knock the golden crown off its tower. Build a launcher, drop
  wrecking balls, or plant a bomb.
- **BRIDGE** — span the gap with beams and planks, then press **ROLL** and get
  the ball to the flag.
- **FREE BUILD** — build anything, then press **QUAKE** and see what is still
  standing.

Parts cost bolts: Beam 4, Plank 3, Ball 2, Wheel 6, Crate 5, Rope 2, Bomb 8.
Beams snap when stretched too far, so towers really collapse. Impacts kick up
dust, bombs boom, and a win rains confetti.

## Files

- `game/index.html` — the page: one canvas, one module script.
- `game/src/main.js` — bootstrap, the game loop, and the `?shot=` scenes.
- `game/src/config.js` — every tuning number, colour and cost.
- `game/src/random.js` — seeded random, so staged scenes are deterministic.
- `game/src/physics.js` — the verlet engine: particles, constraints, collisions.
- `game/src/parts.js` — part factories: beams, planks, balls, wheels, crates, ropes, bombs.
- `game/src/world.js` — modes, goals, budget, bombs, and the scripted scenery.
- `game/src/input.js` — mouse, keyboard, toolbar buttons, placement, grabbing.
- `game/src/render.js` — everything drawn on the canvas, HUD included.
- `game/src/particles.js` — dust, sparks and confetti.
- `game/src/audio.js` — synthesised WebAudio thuds, pops, booms and fanfares.
- `game/src/shots.js` — the four staged screenshot scenes.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` (Node 22 stdlib only).

## Run it

Serve `game/` with any static server, for example:

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in desktop Chrome. Add `?shot=cover`,
`?shot=bridge`, `?shot=build` or `?shot=win` to jump straight to a staged
moment (used for the screenshots in `screenshots/`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
