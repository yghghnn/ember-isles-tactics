# Ember Isles Tactics

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/yghghnn/ember-isles-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/yghghnn/ember-isles-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261214-1600)

An original turn-based tactics game for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261214-1600). Four heroes cross three burning isles on a 12×9 grid, fighting imps, brutes, cultists and the Pyre Titan. It plays fully offline in a desktop browser from static files — no build step, no network requests, no image or audio assets: every sprite is drawn in code and every sound is synthesized with WebAudio.

## How to play

- **Turn order:** units act fastest-first; the gold chip in the turn-order bar is acting now.
- **Move:** blue tiles are reachable. The dashed line previews your path and its move cost; hovering a destination also previews which foes you could strike from there.
- **Attack:** red corners mark enemies in range. The combat forecast shows hit chance, damage range, counterattack and terrain modifiers before you commit. Every miss explains itself in the battle log.
- **Terrain:** Ashwood cover −20% hit · Cinder Hill +15% hit · Waystone cover and healing · Ember Vent burns for 3 · Tide Pools block movement.
- **Heroes:** Bram the Warden (sword and shield), Sable the Archer (range 2–3), Wren the Pyromancer (splash fire), Alba the Cleric (heals 10 HP).
- **Boss:** the Pyre Titan telegraphs a magma slam with orange tiles — move out before its next activation.
- **Controls:** mouse clicks, or arrow keys/WASD + Enter, E to wait, Esc to cancel, H for help, M to mute.
- **Campaign:** three maps (Ember Shore, Ashwood Pass, Pyre Throne) across Story, Standard and Brutal difficulties. Defeat every enemy to clear a map; progress unlocks the next isle.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or open `game/index.html` through any static file server. To rebuild the make.fun dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are regenerated from the game's own scenes (`game/index.html?shot=cover|move|boss|victory`, listed in `shots.json`). A headless rules check lives at `game/index.html?test=1`: the AI plays both sides on all three maps and reports whether every battle reaches a winner.

## Layout

- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.
- `game/index.html` — page shell, HUD panels and overlays.
- `game/src/config.js` — terrain, unit classes, maps, difficulty.
- `game/src/state.js` — battle state, initiative queue, round flow.
- `game/src/pathfind.js` — Dijkstra movement, ranges, threat tiles.
- `game/src/combat.js` — forecasts, strikes, counters, splash, healing, titan slam.
- `game/src/ai.js` — enemy planner and hero autoplay for the self-test.
- `game/src/render.js` — canvas drawing: terrain, units, highlights, particles.
- `game/src/audio.js` — synthesized WebAudio sound effects and ambience.
- `game/src/input.js` — mouse and keyboard translation.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — battle controller and HUD.
- `game/src/rng.js` — seeded random generator.
- `screenshots/` — four real renders of the game.

## License

MIT — see `LICENSE`.
