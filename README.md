# Emberfall — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/77xiaoyu-7/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/77xiaoyu-7/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser.
You wake up in a wild valley with nothing but an axe. Gather by day,
build a campfire before dark — and survive the wolves that hunt at night.

## How to play

Serve the game locally and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

Or just open `game/index.html` in a browser (ES modules need a server
or `file://` with module support; `node serve.ts` is the easy way).

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E (hold) | Gather / chop / mine / pick |
| Space | Swing the axe (attack wolves) |
| F | Eat berries or meat |
| 1 | Build a campfire (2 wood + 1 stone) |
| 2 | Build a wooden wall (4 wood) |
| P / Esc | Pause |
| M | Mute |

## Surviving

- **Day:** chop trees for wood, mine rocks for stone, pick berries for food.
- **Hunger:** it drains all the time and faster at night. At zero hunger
  your health drains. Eat berries (+25) or cooked-by-fire meat (+40).
- **Campfire:** heals you while you stand near it and keeps wolves out
  of its light.
- **Walls:** block wolves (and you). Wolves have 40 HP; your axe does 25.
- **Night:** wolves spawn at the edges and hunt you. Each night brings
  more of them.
- **Score:** days survived × 100, plus gathering, building and wolves slain.

## Screenshots

The game stages its own scenes for screenshots: `?shot=start`,
`?shot=play`, `?shot=night` and `?shot=end` (with `&seed=1`) play the real
rules forward with a simple autopilot, so every shot is a real frame.

## Tech

Plain static files, no libraries and no network requests: `game/index.html`
plus ES modules under `game/src/`, all art drawn in code on canvas, sounds
synthesised with WebAudio. `main.ts` (Node 22, stdlib only) copies `game/`
and `screenshots/` to the output and writes `dossier.json`.

---

Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards
