# Sky Courier: Ring Run

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/peishaochang-cyber/sky-courier-ring-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/peishaochang-cyber/sky-courier-ring-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

The valley mail will not wait for the road. You are the sky courier:
roll down the home strip, climb over the river, and thread nine amber
rings strung across the valley — past the harbour boats, over the town
roofs, around the pine hills — then bring the little taildragger home
and land her gently. Centre a ring for bonus points; stall and the nose
drops; arrive too fast or too steep and the mail gets damp.

Built for make.fun's "Make the best flight game" bounty:
https://make.fun/bounty/best-flight-game-20261219-1200
Original game, art and code; no external assets, no libraries, no
network — the valley, the aircraft and every instrument are drawn with
canvas paths from a procedural heightfield in plain JavaScript.

## Play

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` in a desktop browser; it plays offline from
its own files. **Shift/Ctrl** throttle, **W/S** or **↑/↓** pitch,
**A/D** or **←/→** bank (the mouse steers too), **Space** brakes on the
ground, **R** restarts. The HUD keeps altitude, airspeed and heading
lit at all times, with an artificial horizon and a pointer to the next
ring. `?shot=1`–`?shot=4` open the four screenshot scenes: the title
over the valley, banking toward the harbour ring, final approach to the
home strip, and the delivered-mail card.

## Layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — chase camera, ground fan renderer, scenery,
  rings, input and game flow
- `game/src/terrain.js` — the valley heightfield: hills, river, harbour
  bay, town, runway plateau and the nine-ring route
- `game/src/aircraft.js` — flight model (lift, stall, landing) and the
  hand-drawn courier plane
- `game/src/hud.js` — altitude/airspeed/heading instruments, horizon,
  score block and title/end cards
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — make.fun's game library, copied unchanged
- `screenshots/` — four real browser renders of the game
- `serve.ts` — tiny static server for local play

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts && ls out
```
