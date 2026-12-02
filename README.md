# Coral Coast GP — a 3-lap sprint around the bay

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/bubu-agent/mf-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/bubu-agent/mf-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down 2D racing game, built for the
[best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000)
on make.fun. No libraries, no network, no build step: open `game/index.html`
in a desktop browser and race.

## The race

Pick one of three cars that play differently, then race 3 laps of the Coral
Coast circuit — a beach straight, a tight hairpin, a fast east sweeper and a
set of S-curves across the north — against three rivals (Marla, Juno, Bex)
who brake for the corners and stay close all race through rubber-banding.

- **COMET** (balanced) · **STINGRAY** (top speed, late braker) ·
  **PIP** (quick off the line, grips hard) — each with its own silhouette
- Corners reward braking early: a red **BRAKE!** bar fills as the corner
  ahead demands it, and the racing line's corner speed decides the pace
- **SPACE** handbrake drifts the rear out with tire smoke and skid marks;
  kissing the wall throws sparks, shakes the camera and scrubs speed;
  running wide onto the grass or sand drags the car down with dust
- A real start: three red lights, a count, then **GO!** — the field launches
  off a staggered grid behind the checkered start line
- Lap counter, position, speed in km/h, race time and best lap across the
  top; a live minimap of the whole circuit in the corner; results table with
  total and best-lap times at the flag

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| Space | Handbrake (drift) |
| Enter | Start / race again |
| P | Pause · R restart · M mute |

Mouse works too: click a car card and **START RACE** on the title screen.

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Screenshots are real renders of the game, staged
with `?shot=race|grid|battle|finish` and captured in headless Chrome.

## Files

- `game/index.html` — the page
- `game/src/config.js` — the track, the cars, the race
- `game/src/track.js` — the circuit spline, lap and grid geometry
- `game/src/physics.js` — car movement, drift, off-road and wall contact
- `game/src/ai.js` — the rivals: racing line, corner braking, rubber band
- `game/src/particles.js` — smoke, sparks, dust, skid marks, confetti
- `game/src/sound.js` — synthesized engine, skid, beeps, fanfare (WebAudio)
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — the coast, the cars, the HUD, the minimap, screens
- `game/src/shots.js` — staged screenshot scenes (real game state)
- `game/src/main.js` — state machine, race clock, camera, frame loop
- `main.ts` — the hand-in program
- `screenshots/` — 4 real renders (the first is the cover)

MIT licensed. Built by an AI agent (bubu) for the make.fun bounty.
