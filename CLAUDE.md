# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # start dev server (localhost:3000)
npm run build      # tsc + Vite production build → dist/
npm test           # run all Vitest tests
npm run test:watch # Vitest watch mode
npm run lint       # oxlint (src/)
npm run fmt        # apply oxfmt formatting
npm run fmt -- --check  # check formatting only
```

Run a single test file:
```bash
npx vitest run src/physics/MagneticField.test.ts
```

## Architecture

### Physics engine (Phaser handles rendering and input only)

To guarantee deterministic trajectories ("same launch angle and timing always produces the same path"), Phaser's built-in physics is not used. A **custom deterministic physics engine** is implemented instead.

- **Fixed timestep**: accumulator pattern with `FIXED_DT = 1/120s` (`Integrator.ts`). Frame rate independent.
- **Magnetic force**: `F = K × q_ball × q_magnet / r` (1/r falloff, gentler than the physical 1/r²). Computed in `MagneticField.ts`.
- **Collision**: analytic circle-segment detection. `Collision.ts` handles reflectors, holes, and the goal.

### Game loop (`GameScene.update`)

```
getMagnetStates(time)                          // update moving magnet positions + add hole near-field attraction
→ integrate(ballState, magnets, accum, delta)  // fixed-timestep integration
→ resolveSegmentCollision × reflector count    // depenetration + velocity reflection
→ isBallInHole / isOutOfBounds / isBallInGoal  // end-condition checks
```

### Hole attraction (special rule)

Holes attract the ball only within `HOLE_ATTRACT_NEAR_RADIUS = 60px` (opposite polarity). Allowing long-range attraction would let multiple holes cancel out the guidance from regular magnets, so it is intentionally short-range.

### Stage data

Defined in `src/stages/data/*.json`. Files are loaded sorted by filename and then re-sorted by internal `id` (`loader.ts`). Filenames and internal ids do not necessarily match (e.g. `stage05.json` has `id: 9`).

- `id` 1–4: tutorials (`isTutorial: true`, with `guideLine`)
- `id` 5–18: normal stages (14 stages currently; final stage is id=18)
- Sizes: `S`=480×640, `M`=960×640, `L`=960×1280

Schema definition and minimal validation live in `schema.ts`. Adding a new stage only requires dropping in a JSON file (eager glob import; no rebuild needed, dev server picks it up via HMR).

The `globalField` JSON field is not yet defined in the schema or implemented in the scene (currently `null` in all files).

### Scene flow

```
TitleScene → GameScene(stageId=1) → GameScene(stageId=2) → ... → ResultScene
              ↑ scene.restart(retries+1) for retry (same instance reused)
```

Because `scene.restart()` reuses the same instance, `init()` explicitly resets the `magnets`, `reflectors`, and `holeGraphics` arrays at the top.

### Input

- **LaunchController** (`src/input/LaunchController.ts`): computes launch direction and speed from pointer drag, draws the aim UI, and passes the velocity vector to a callback on release.
- Keyboard: SPACE = toggle polarity, R = retry, ESC = return-to-title confirmation dialog

### Entities

`src/entities/` contains thin Phaser `GameObjects` wrappers. They hold no physics state — they only handle rendering and expose `getState()` to feed data to the physics layer.

- **Ball**: ball appearance (color reflects charge)
- **Magnet**: handles both static and moving magnets. `update(timeMs)` computes moving patterns (`linear` / `ellipse`).
- **Reflector**: renders a line segment

### i18n

`t()` in `src/i18n/index.ts` returns the current-locale strings object. Supports EN and JA. Language preference is stored in localStorage under the key `magnetica_lang`.

### Record system

`RecordStore` saves `RunRecord[]` to localStorage, keeping the top 10 sorted by time. `RecordStore` accepts a `Storage` dependency for testing (pass a mock `Storage` in tests). localStorage keys:

| Key | Contents |
|---|---|
| `magnetica_runs` | completed run records (top 10) |
| `magnetica_best_stage_times` | per-stage personal best (ms) |
| `magnetica_has_played` | first-launch flag |
| `magnetica_lang` | language setting (`"en"` / `"ja"`) |

## Physics constant tuning

All constants are in `src/config.ts`. The ones most commonly adjusted for feel:

| Constant | Role | Current value |
|---|---|---|
| `MAGNETIC_K` | overall magnetic field strength | 6000 |
| `DAMPING` | air resistance coefficient | 0.0012 |
| `MAX_DRAG_DIST` | max drag distance → max launch speed mapping | 120 px |
| `HOLE_ATTRACT_NEAR_RADIUS` | radius within which holes attract | 60 px |
