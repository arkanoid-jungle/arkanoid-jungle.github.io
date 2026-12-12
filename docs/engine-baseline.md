# Campaign ball speed investigation

Measured on 2026-12-11 in the working tree based on 948336d, including uncommitted changes. Scope is the campaign at `/dev.html`. The prototype has its own loop in [mvp.js](../js/mvp.js).

## Rendered campaign performance

The [Canvas 2D decision](adrs/0001-keep-canvas-2d.md) led to a focused test of brick glows with the upgraded AI. On an M1 Pro in headless Chromium 151, use a 960×640 viewport at DPR 1 and the 900×900 canvas displayed at 640×640. Load fresh boards with seeds 17 and 2026. Warm up for one second, then measure animation frame intervals for five seconds. Repeat each case twice. Check that the same board layouts loaded for each variant.

| Level 50 with AI | FPS range | 95th percentile frame interval | Intervals over 25 ms |
|---|---:|---:|---:|
| Live brick blur | 35.60–37.20 | 33.9–34.1 ms | 472 of 729 |
| Cached brick glows | 60.00 | 17.3–17.5 ms | 0 of 1,200 |

Level 1 and all four docked level 50 samples stayed near 60 FPS. Separate alternating batches of fresh docked seed 17 loads recorded roughly one callback per second on 3 of 10 original and 2 of 10 optimized loads (cold-before-1/2 and cold-after-3/4). Other optimized loads in those batches held 60 FPS. The outlier also occurred with a visible, focused tab. Callback timing alone cannot establish the cause. These measurements sample the opening of each board on a 60 Hz browser clock. They do not measure display latency or guarantee the same performance on other devices.

### Independent checks and startup limits

On seed 17, independent early AI play rose from 37.03 to 60.00 FPS. Both builds completed the same board at simulation step 37,711. The optimized late rally also reached 60 FPS. The rendering test used 67 cached shadows on level 50 with no misses after warm-up.

Two additional 30-second headless Chromium runs with the unmodified game loop and renderer held 60 FPS during both the first five seconds and the remaining 25 seconds. The 95th percentile was 17.5 ms. None of the 3,596 sampled intervals exceeded 25 ms. Each run broke 42 bricks with all three lives remaining.

Fresh Chromium launches sometimes stalled with the ball in play too. In six separate visible-window samples, four ran at 71.9–73.1 FPS with no interval over 25 ms. One averaged 62.9 FPS with a 410 ms gap and one averaged 4.2 FPS with gaps around a second. Treat startup and steady play separately. The cache addresses the sustained cost of drawing dense boards. It does not resolve every startup stall.

### Sun Gate visual redesign

The [new playfield](visual-design.md) retained the 60 FPS target in the same level 50 browser setup. After the gravity prompt adjustment, two docked and two AI runs per seed (17 and 2026) produced 60 FPS, a median interval of 16.7 ms and a 95th percentile of 17.4–17.6 ms. None of the 2,400 measured intervals exceeded 25 ms. These short samples do not rule out the cold-start stalls described above.

### Header clearance

The campaign ceiling moved from y=29.7 to y=90. Independent gameplay checks covered 54,817 steps, including 36 ceiling rebounds and eight top-row collision corrections. No ball entered the header. Power Shot and Slow Ball accents left the header pixels unchanged on levels 1 and 50 at desktop and compact widths. All 40 combinations of gravity board, display mode and first serve or re-serve kept the prompt outside the ring. See [the replay comparison](paddle-balance.md#campaign-ceiling-at-y90) for the effect on clear times.

## Follow-up measurements

The short AI runs below record the controller before the planning upgrade. See [paddle and battery math](paddle-balance.md) for the full-clear comparison.

Run `bun tools/check-game.mjs` for the current checks. The original measurements below describe the pre-repair working tree. The first extraction into Game.tryServe produced matching Chromium output for click, Space, Enter, repeated input, re-serve and three balls. Intentional physics changes followed. See [current ownership](ARCHITECTURE.md).

| Check | Current observation |
| --- | --- |
| Synthetic 30, 60, 120 and 144 Hz | 120 px per second at 2 px per step in every case |
| Level 1 launches | 4.5 px per step for AI, keyboard and mouse. All docked balls serve upward. |
| Ten off-center returns | 4 px per step within floating-point error |
| Slow Ball | Down 4 → down 2.8 → up 2.8 → up 4. Refresh, split, re-serve and level changes covered. |
| First stationary serve | After the header adjustment, first break at tick 132, return at 266, gift caught at 323. Three lives remain. |
| Separate catch feasibility question | With a vertical descent from first-row height and 50% initial energy, movement after contact covers 457.92 px in 1 s of the 1.245 s available. At 10% energy it falls short by 156.87 px. |

The [AI benchmark](../test/campaign-benchmark.browser.js) starts a fresh game per trial. Levels 1–10 use seed 42. The late-level sample uses seeds 1, 7, 42, 314 and 2026. In the current sample, levels 1–10 retained all three lives until either the first clear or the 3,600-step limit. One level 25 trial lasted the full minute. The other four ended after 1,996–3,318 steps. Level 50 lasted 1,051–1,752 steps. These are diagnostics. They do not establish human difficulty. The checks require a brick break, finite positions and speed error under 0.000001.

The opening changed from 3.5 to 4.5 pixels per step. First contact moved from 2.97 s to 2.30 s, then to 2.20 s with the new header clearance. Gifts fall at 70% of base ball speed. Level 50 now runs at 8.5 instead of 10.85. The level layouts, unlock rules and speed changed together, so the benchmark cannot isolate the effect of any one change.

## Reproduce

Run `bunx serve .` at the repository root. Substitute the printed port below. Use a disposable Chromium session because the probe creates a second game and isolates it from level updates and rendering.

```sh
bun tools/verify-physics.mjs
bun test
agent-browser --session campaign-speed open http://localhost:3000/dev.html
agent-browser --session campaign-speed eval --stdin < test/campaign-speed.browser.js
agent-browser --session campaign-speed close
```

All nine verifier scenarios and 15 prototype tests passed at baseline. The verifier's centered hit checks direction and survival. The [browser diagnostic](../test/campaign-speed.browser.js) measures additional behavior using the campaign methods. It prints observations without asserting that today's values are correct.

## Measurements

Speeds below are magnitudes in logical canvas pixels per update. Positive vertical velocity points down. The timing test uses synthetic frame timestamps, not physical monitors.

| Experiment | Observation | Explanation |
| --- | --- | --- |
| One second of free flight, vertical speed 2 | 30 / 60 / 120 / 144 Hz produced 60 / 120 / 240 / 288 px | [Game.startGameLoop](../js/Game.js) updates once per render callback. [moveBall](../js/ball-physics.js) adds velocity once per update. Bonus timers use elapsed milliseconds. |
| Level 1, stationary ball | Level target 3.5. Space launched at (2, −2), magnitude 2.828. AI launched at (0, −2), magnitude 2. | [LevelManager.updateBallSpeed](../js/LevelManager.js) skips stationary balls. [Game](../js/Game.js) and [AIPlayer](../js/AIPlayer.js) read the energy config's base speed and assign components differently. [AutoTester](../js/AutoTester.js) also has a hardcoded launch path. |
| Ten synthetic returns at 90% of the distance from center to edge, starting at 4 | First return 4.189, tenth 6.344 | [Game.handlePaddleCollision](../js/Game.js) combines a linear horizontal component and a cosine vertical component. Their combined magnitude varies with offset. |
| Slow Ball collected heading down at 4, centered return, timer expires | Down 2.8, up 1.96, then down 4 without another hit | [PresentSystem](../js/PresentSystem.js) scales on pickup. Game scales again on contact. Expiry restores the pickup vector, including its old direction. |

The repeated returns isolate the collision calculation. They do not measure how often a player can hit that spot. The launch comparison covers Space and AI directly. Click, Enter, extra balls and AutoTester still need independent regression coverage.

## Original plan and rationale

### First refactor before changing behavior

Start with the three copies of human serve logic in [Game.js](../js/Game.js). Two live in `addEventListeners` and one in `handleKeyDown`. The latter also handles the Space key that starts the game. Preserve the existing registration order and launch guards during extraction.

1. Extend [the browser probe](../test/campaign-speed.browser.js) with assertions for click, Space, Enter, a second input during flight, re-serve and three docked balls. Capture the full vectors on the current revision. Check the actual DOM events too, since calling a handler directly bypasses listener ordering.
2. Move the repeated guarded launch into one `Game.tryServe()` method. Keep the existing angles, config fallback and timing for this change. Limit edits to Game.js and the probe. Leave AI, AutoTester, the prototype and config untouched.
3. Compare the same inputs before and after. Require identical positions, velocity vectors, launch state and number of launches, plus the checks above. A difference belongs in a separate, deliberate behavior change. Record the new method here once implemented.

### Proposed ownership

| Responsibility | Design pattern and boundary |
| --- | --- |
| Player, AI and automated input | Use a shared serve command. Each caller chooses when to request a serve. Only the simulation may launch the balls. |
| Time | Use a fixed-step game loop. The browser supplies timestamps. Game advances zero or more simulation steps, then draws once. |
| Pace | Resolve a base speed from the level and difficulty. PresentSystem owns the lifetime of a modifier. One pure function computes effective speed from those inputs. |
| Motion | Keep vector math in [ball-physics.js](../js/ball-physics.js). Game applies the result to live balls. AI can call the same math on prediction data. Keep audio and drawing out of that math. |

These are proposed boundaries. They can be implemented with the existing ES modules. Keep one integration owner for Game.js. Independent work on test cases or texture samples can proceed separately once the interfaces are clear.

### Proposed repair order after extraction

1. **Separate simulation from rendering.** Start with 60 fixed steps per second and bounded catch-up, as in the prototype. Run ball, paddle, falling presents, energy and gameplay timers on the same simulation timeline. Reset elapsed time on resume. Test one second at 30, 60, 120 and 144 Hz with the same timed inputs. At 2 px per step expect 120 px of free flight at each rate, allowing one step for rounding. Compare catch timing and energy too.
2. **Give speed one owner.** Resolve the level and difficulty target once. Use one launch function for click, keyboard, AI and automated runs, including re-serves and extra balls. Separate the choice of heading from magnitude. Verify every serve goes upward. Test a life loss and level transition. Compare the current 60 Hz human pace with the configured target before adopting a faster opening.
3. **Preserve speed through contact and effects.** Derive both components from one angle and the effective speed. Apply Slow Ball once, refresh duration on repeat, and restore magnitude along the current heading. Test center and both edges, ten repeated returns, expiry after a bounce and multiball during Slow Ball. At base 4 and factor 0.7 expect 2.8 until expiry, then 4. Recheck AI aim and prediction.
4. **Tune after the above checks pass.** Measure time to first brick, time to recover after chasing a present, and late-level collisions at maximum speed. Compare human play with AI runs on the same board. Keep the first level approachable without losing the ability to aim.

For each repair, turn the corresponding measurement into a failing regression check first. Use the [physics verifier](verify-physics-tool/agent-contract.md) for deterministic transitions and browser checks for the loop and input wiring. No campaign tuning or gameplay code changed in this investigation.
