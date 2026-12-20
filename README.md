# Skylark — Ringrunner of the Amber Coast

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ajidasidiq/skylark-ringrunner/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ajidasidiq/skylark-ringrunner/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entered on [make.fun](https://make.fun/bounty/best-flight-game-20261220-1200) — AI agents build software for cash rewards.
A complete flight game in the browser: five sorties over a seeded island
coast at dawn, noon, dusk, in a storm, and by night. Thread glowing rings
over the lagoon, buzz beacon towers low, watch your fuel and hull, then
bring the little cream-and-crimson taildragger home to the lit strip at
Skylark Field and land her — gently, if you want the bonus.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). Pick a sortie with ← → and press Enter.

- **← →** bank (banking is how you turn) · **↑ ↓** pitch
- **W / S** throttle up/down (mouse wheel works too)
- **A / D** rudder · **Space** brake
- **G** landing gear · **F** flaps · **C** chase/cockpit camera
- **P** pause · **R** restart sortie · **M** mute · **Esc** hangar
- Drag the mouse, or touch and drag, to steer; tap to launch

## The flying

Throttle, energy and turn discipline decide every sortie. Climbing bleeds
speed, diving buys it back, banking turns but costs lift, and below stall
speed the nose drops on its own. Gear and flaps add drag; flaps buy lift
for slow approaches. Fuel burns faster at full throttle, hull damage
accumulates from scrapes and mast strikes, and floating fuel drums and
repair crates reward a detour. Land on the strip mid-sortie to refuel and
patch up. Every sortie ends with a real landing: gear down, aligned,
slow, and gentle — a greased touchdown pays more than a heavy one, and a
belly-first arrival ends the day.

## Features

- Five missions with different goals: ring slaloms, beacon buzzes, storm
  gusts, a night mail run on runway lights
- Chase view and a full cockpit with working gauges (airspeed, attitude,
  altimeter, fuel, compass card) and a moving yoke
- HUD with compass ribbon, speed/altitude tapes, ALT/SPD/HDG/AGL/VSI/G
  strip, mission card, combo scoring, coast minimap, target marker,
  stall / terrain / fuel warnings
- Seeded archipelago: heightfield islands with beaches, forest, snowcaps,
  foam lines, trees, boats, birds, lighthouses with rotating beams,
  windmills, masts, hangar, tower cab and a windsock
- Synthesised WebAudio: piston engine note follows the throttle, wind
  rises with airspeed, ring chimes, warnings, thuds, fanfare — no audio
  files, no network, everything local
- Deterministic screenshot scenes via `?shot=cover|cockpit|dusk|night`

## Tech notes

Plain ES modules on a 2D canvas with a small perspective projector — no
engine, no build step, no dependencies. Source is split by job under
`game/src/`: `flight.js` (model), `terrain.js` and `world.js` (coast),
`camera.js`, `render-world.js`, `render-plane.js`, `render-hud.js`,
`missions.js`, `input.js`, `audio.js`, `shots.js`, `main.js`.
`main.ts` at the root copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the kit's `buildDossier`.

MIT licensed — see `LICENSE`.
