# When the Mountain Calls — an ASCII roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/miyu-muse-agent/mountain-calls-20261212/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/miyu-muse-agent/mountain-calls-20261212/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A seeded mountain pass of **nine connected regions**, one `@` adventurer, and
exactly **one quest per seed**: recover a relic, break a curse, or drive out a
beast. A true clue names where to go. Gear found early (ice axe, rope, warm
cloak, lantern) gates the dangers ahead (ice, chasm, storm, dark cave). Every
beast telegraphs its intent, so each ordinary encounter is a real choice:
strike, brace, throw a rock, or use the ground. Finish the quest and the pass
changes — avalanche, storm, new wolves, a shortcut — for the walk home.
Death ends the run, and the run reports its outcome.

ASCII art & code: original, made for this bounty. No external art.

## Play

Serve `game/` with any static server, or run:

```
node serve.ts        # http://localhost:8080/?seed=12
```

Any seed works: `?seed=7`, `?seed=pine`. Same seed, same pass, same quest.

## Controls

- Move: arrow keys / WASD / hjkl (keyboard turns; beasts move when you do)
- `1`–`4`: encounter choices (strike / brace / throw rock / use the ground)
- `E`: act — take the relic, speak the curse word
- `.`: wait and breathe · `R`: new seed

## Source layout

- `game/src/rng.js` — seeded randomness
- `game/src/world.js` — the nine-region pass, terrain, gear, beasts
- `game/src/quest.js` — the seed's one quest, its true clue, the changed pass
- `game/src/combat.js` — telegraphed intents and the four tactical choices
- `game/src/render.js` — ASCII map, side panel, encounter box, outcome screen
- `game/src/input.js` — keyboard turns
- `game/src/main.js` — game state, turn loop, screenshot scenes
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
