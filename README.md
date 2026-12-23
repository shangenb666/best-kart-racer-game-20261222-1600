# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/shangenb666/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/shangenb666/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**CINDER CIRCUIT — drift the hairpins, hold the orb or fire it, cross first.**

An original pseudo-3D kart racer in plain canvas: no engine, no image or audio files, no network. Eight karts on a staggered grid, three laps, and an item slot that always asks a question — the Ember Orb you just picked up can spin Mira now or wait for the leader, and the HUD says so while you decide.

- **3 tracks** — Ember Canyon (sunset hairpins), Tideglass Coast (sea-glass straights), Frostpine Pass (aurora dusk, icy chicanes). Each is 1.8–2.0 km, 6–8 bends, with its own scenery, palette and one signed **shortcut chute**: a narrow dirt strip on the shoulder that skips the off-road penalty and feeds a boost pad, if you can hold it.
- **8 racers** — you plus Mira, Tobin, Sable, Juno, Kaito, Petra and Rook, distinct by colour, name-plated in the pack, rubber-banded so the race stays a race. They burn peppers, drop slicks in your line, raise bubbles and fire orbs back at you — every move announced in the event feed.
- **6 items, position-weighted** — Turbo Pepper, Ember Orb (homing), Frost Slick, Aegis Bubble, Comet Crown, Storm Bell. Leaders draw defence; the tail draws comebacks. 24–27 item boxes a lap in rows of three, respawning after 1.4 s.
- **Drift with intent** — hold Shift into a bend: blue sparks at 0.65 s, orange at 1.55 s, release to spend the charge as boost. Sit in a rival's wake for a second and the slipstream slingshots you past. Hits spin you exactly once; a bubble eats one hit and says so.
- **Full race frame** — countdown lights, lap counter and clocks, live standings tower with gaps in seconds, minimap with every kart, speedo with drift-charge bar, pause, and a results table with projected gaps for karts still out.

`8 RACERS × 3 TRACKS × 3 LAPS × 6 ITEMS = 432 RACES · 27 ITEM BOXES A LAP · 1 SHORTCUT EACH`

## Play

`W`/`↑` accelerate, `S`/`↓` brake, `A` `D`/`←` `→` steer, `SHIFT` hold to drift and release for boost, `SPACE` (or `F`, or click the item slot) use the held item. Holding the mouse steers toward that side and holds the throttle. `P` pauses, `M` mutes, `R` restarts; on the menu, click a track card or press `1`–`3`, and click a swatch to pick your kart colour. Sound is synthesized in the browser — engine hum pitched by speed, drift hiss, item chimes, countdown beeps, a finish fanfare.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` to the output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

`screenshots/1-cover.jpg` is the cover: lap 2 of 3 in Ember Canyon, 3rd of 8, an Ember Orb in the slot with the fire-or-hold decision on the banner, Mira and Tobin ahead, an item-box row coming up. The others show the 8-kart grid under the countdown lights, an orange drift charge on the final lap at Frostpine Pass, and crossing first at Tideglass Coast. All four are renders of the game itself (`?shot=cover|grid|drift|finish` presets in `game/src/shots.js`).

## Layout

- `game/index.html` — the page; `game/src/` — `config.js` (tracks, racers, items, tuning), `track.js` (segment building, scenery, boxes, chute, minimap outline), `state.js` (race state, standings), `physics.js` (driving, drift, slipstream, rival AI, items), `sprites.js` (karts, scenery, item icons), `render.js` (pseudo-3D road, HUD, menu, results), `input.js`, `audio.js` (synthesized sound), `shots.js` (screenshot presets), `main.js` (loop).
- `main.ts` — hands the game in with `vendor/makefun-game.ts` (the kit's copy, unchanged).
- `screenshots/` — four renders of the game itself; the first is the cover.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xt6z1twn&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
