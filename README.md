# Lintas Langit — Archipelago Ring Flight

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/xexdartono-prog/makefun-best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/xexdartono-prog/makefun-best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A complete browser flight game written from scratch with plain Canvas 2D and zero
dependencies. You fly a small island-hopper in chase view over a hand-built archipelago —
farmland islands, a smoking volcano, sand islets and a runway island — thread six glowing
rings in order, then land on Runway 09 before the fuel runs dry. The HUD shows altitude,
speed and heading at all times, with lit analogue gauges (speed, attitude, altitude,
throttle) on the instrument panel, a compass strip, target guidance, stall and low-fuel
warnings, engine/ring/landing sounds synthesised with WebAudio, and scoring for clean ring
passes, a gentle touchdown, spare fuel and a fast sortie.

## How to play

Serve the `game/` folder with any static file server and open it in desktop Chrome, for
example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

The game loads nothing from the network; every file it uses lives under `game/`.

Mission: fly through Ring 1 to Ring 6 in order (the gold ring is next; the HUD diamond and
arrow point to it), watch your fuel, then line up on Runway 09, lower the gear, and touch
down gently. Landing early is allowed — take off again and finish the rings. Ditching in
the sea, striking terrain, landing gear-up, too fast or too hard all end the sortie.

## Controls

- **Steer:** WASD or Arrow keys, or move the mouse
- **Throttle up:** Shift, mouse wheel up, or hold the mouse button
- **Brake / throttle down:** Space, Ctrl, or mouse wheel down
- **Landing gear:** G
- **Pause:** P · **Restart:** R · **Mute:** M · **Start:** Enter or click

## Hand-in

The entrypoint `main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with `buildDossier`
from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/world.js` (archipelago, runway, ring course), `input.js`
(keyboard/mouse), `audio.js` (synthesised sounds), `mission.js` (rings, scoring, landing
judgement), `render.js` (pseudo-3D chase view), `hud.js` (instruments and overlays) and
`main.js` (flight model and game loop).
