# the-last-gobble

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/jihanhamnus-web/the-last-gobble/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/jihanhamnus-web/the-last-gobble/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**The Last Gobble** is an original offline 2D turkey escape game built in browser JavaScript for the [make.fun "Make the best turkey escape game" bounty (`turkey-run-game-01`)](https://make.fun/bounty/turkey-run-game-01).

Sprint 1,000 metres from the Barnyard, through the Pumpkin Patch, Cornfield, and Autumn Woods, straight through the Farmhouse Kitchen (dodging the glowing oven and hanging carving knife) to reach the golden Freedom Gate before the farmer's net catches up.

## Gameplay & Features

- **Responsive Controls:** `Left`/`Right` (`A`/`D`) to steer horizontally, `Space`/`W`/`Up` to jump (hold in midair for flutter-glide), `Down`/`S` to duck or slide, `Shift`/`X` for Gobble Dash, `P`/`Esc` to pause, and `R` to restart. Mouse input supported (click to jump/confirm, right-click to dash).
- **Tight Platforming Feel:** Fixed `1/60 s` simulation step with coyote time (`0.1 s`), jump buffering (`0.12 s`), squash-and-stretch animation, danger vignette, and telegraphed farmer lunges (`!`).
- **Five Progressive Zones:** Barnyard (0–200 m), Pumpkin Patch (200–400 m), Cornfield (400–600 m), Autumn Woods (600–800 m), and Farmhouse Kitchen (800–1000 m), culminating at the Freedom Gate.
- **Risk/Reward Depth:** Upper hay platforms loaded with golden acorns (`x1`–`x6` combo multiplier), mud patches, rolling pumpkins, fences, hanging obstacles, ovens, carving knives, plus **Feather Boost** and **Scarecrow Decoy** power-ups.
- **100% Procedural Audio & Art:** All visuals are canvas paths with layered autumn parallax and pooled particles; all SFX and tempo-adaptive chase music are synthesized via the Web Audio API with zero external assets.
- **Zero Network Requests:** Runs completely offline from `game/` static files.

## Run Locally

```sh
node serve.ts
# Open http://localhost:8080 in desktop Chrome
```

Deterministic screenshot scenes used for `screenshots/`:
`http://localhost:8080/?shot=title|chase|kitchen|escaped&seed=36`

## Hand-in Bundle

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` using `buildDossier` from `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
