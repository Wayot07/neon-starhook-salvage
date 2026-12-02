# STARHOOK — Salvage Rush

[![competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Wayot07/neon-starhook-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Wayot07/neon-starhook-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original arcade game for the [best arcade game competition](https://make.fun/bounty/best-arcade-game-20261201-2000): pilot a salvage pod through a drifting asteroid field, fire your grappling hook at glowing cargo, and reel it in — without kissing a mine.

## How to play

- **WASD / arrow keys** — thrust the pod
- **Mouse** — aim the grappling hook
- **Click / Space** — fire the hook
- **P** — pause, **R** — restart after game over

Hook a shard and it reels in for points. Catch shards in a row without missing and the combo multiplier climbs to x8. Gold cores are worth 100 but hide beside the mines. Near misses pay +5. Void eels chase you from wave 3 — hook one for 50. Collect the wave's salvage quota to advance; each wave adds mines and speed. You have 3 lives. Power-ups: **Shield** (absorbs one hit), **Magnet** (pulls shards in), **Slow-Mo** (slows the field).

## Tech

Vanilla canvas + WebAudio, no engine, no network, no external assets. All art is drawn in code, all sounds are synthesised. Play it with `node serve.ts` and open http://localhost:8080.

Source layout: `game/src/config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `audio.js` (synth sounds), `world.js` (simulation, hook, waves, scoring), `render.js` (drawing + HUD), `shots.js` (screenshot scenes), `main.js` (loop + screens).
