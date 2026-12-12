# Campaign architecture

[Mission](../MISSION.md) · [Roadmap](ROADMAP.md) · [Measured behavior](engine-baseline.md) · [Paddle and battery math](paddle-balance.md)

## Architecture decisions

Write a short ADR for choices that constrain multiple systems or would be expensive to reverse. Keep tuning values and experiments in the baseline or roadmap. When a decision changes, link the superseding ADR from the original.

- [0001 · Keep Canvas 2D for the campaign](adrs/0001-keep-canvas-2d.md) — accepted

## Two entry points

- [index.html](../index.html) loads [main.js](../js/main.js), waits for Game.ready and wires the campaign controls. Settings consume their own keyboard events. [dev.html](../dev.html) enables developer tools in the same campaign. Keep public guide and practice links in public mode.
- [prototype.html](../prototype.html) loads [mvp.js](../js/mvp.js) and [one-board.js](../js/one-board.js). The prototype has its own rules, clock and 60° paddle range. Both games import [ball-physics.js](../js/ball-physics.js). Run both browser suites after changing shared code.

## AI control

[AIPlayer](../js/AIPlayer.js) translates a plan into left, right or release. [The planner](../js/ai-planner.js) projects contacts on copies of the ball and brick damage, checks reachable return angles and considers detours for gifts. The live paddle and energy system enforce movement limits. Keep prediction separate from authoritative collisions and scoring.

The planner estimates reach with current acceleration and speed limits. Charge changes, other balls and explosions can invalidate a forecast. Replan from the live board each step. Use the [full-clear benchmark](paddle-balance.md#measuring-an-ai-clear) to assess progress and the physics verifier to check motion rules.

## Ownership and flow

1. **Input.** [Game](../js/Game.js) owns the start, settings, playing and game-over states. Click, Space, Enter, [AIPlayer](../js/AIPlayer.js) and [AutoTester](../js/AutoTester.js) request a serve through Game.tryServe. Docked balls follow the current paddle. Serves require an initialized board in play. The main ball goes straight up, extras fan out at ±45°. Mouse coordinates are mapped from displayed pixels to canvas units.
2. **Clock.** [simulation-clock.js](../js/simulation-clock.js) advances at 60 steps per second and caps catch-up at five steps. The browser renders once per frame. Hidden tabs and inactive screens discard elapsed time. Movement uses canvas pixels per step. Gameplay timers use milliseconds. Demo scheduling, audio playback and some presentation effects still use wall time.
3. **Board.** [ConfigManager](../js/ConfigManager.js) resolves difficulty and [level data](../config/level-difficulty.json). [LevelManager](../js/LevelManager.js) uses [brick-layout.js](../js/brick-layout.js) for geometry. The [opening boards](../js/opening-boards.js) override cell placement and durability on levels 1–3. Match the configured row and column counts when editing these layouts. Later levels combine generated patterns with [special placements](../js/campaign-specials.js). The [field guide](../js/field-guide.js) renders previews from those same boards. See [campaign rules](CAMPAIGN.md). During the clear animation, balls dock and effect timers pause. A new serve starts the next board.
4. **Speed.** LevelManager.ballSpeed combines the level target with [PresentSystem](../js/PresentSystem.js)'s active factor. Slow Ball scales moving balls on pickup and reverses that scale on expiry. A refresh extends the timer. Newly split balls inherit the current magnitude. The return angle depends on the signed offset from paddle center. A normal hit preserves speed. Campaign movement runs through Game.updateBall, not the older Ball.update method. AI predicts free flight with the same field and wall calculations and re-evaluates after impacts.
5. **Stamina.** [EnergySystem](../js/EnergySystem.js) reads base values from [energy-config.json](../config/energy-config.json) before applying level multipliers and thresholds. [Paddle](../js/Paddle.js) applies the speed multiplier to movement limits and acceleration. Rest and wall contact recover energy. The legacy ball.baseSpeed setting does not set campaign serve speed.
6. **Presentation.** Game.render delegates active play to [playfield-render.js](../js/playfield-render.js) and other scenes to [screens.js](../js/screens.js). [main.js](../js/main.js) mounts the HTML controls and routes keyboard events. The [theme](../js/theme.js) supplies shared colors, lettering, crest and gift symbols. See [The Sun Gate](visual-design.md) for composition and review criteria.

### Playfield

The renderer reads game state and composes scenery, brick grid, status rail, paddle, drops, effects, ball and prompts. A level clear still belongs to active play until LevelManager advances the board.

[Campaign geometry](../js/campaign-geometry.js) sets the ceiling at the lower edge of the status rail (y=90), the first row at y=126 and the lowest allowed brick edge at y=540 on the 900-unit board. A ball of radius 9.9 rebounds with its center at y=99.9. The 36-unit passage leaves 16.2 units of vertical travel above an intact top row. The simulation and AI pass the same ceiling to moveBall. The field guide shares the brick layout. The one-board prototype keeps its separate ceiling at 3.3% of board height.

### Brick rendering

[LevelManager](../js/LevelManager.js) assigns each slot one of four faces when building a board. [variantGrid](../js/brick-art.js) uses the level, row and column and excludes the faces directly above and to the left. This keeps the pattern stable without consuming gameplay randomness. Gates and switches share a sun emblem for the whole board.

[Material painters](../js/brick-materials.js) draw the [brick designs](visual-design.md#brick-materials) with optional texture from the [sprite sheet](../images/jungle-bricks.png). The face cache holds up to 320 sprites and distinguishes variants, dimensions, texture readiness and visible state, including reinforcement and reveal. Damage and remaining-hit marks are composited separately. Layout owns the collision rectangle regardless of the painted silhouette.

[Brick](../js/Brick.js) draws the animated rims each frame. The [glow cache](../js/glow-cache.js) stores only the shadow, keyed by shape, size, color and blur step. It caps the shared cache at 512 sprites. Keep position and animation phase out of the key so bricks can reuse shadows. The [rendering test](../test/campaign-render.browser.js) checks appearance, motion and cache growth. See the [rendered measurements](engine-baseline.md#rendered-campaign-performance).

## Verification

Run `bun tools/check-game.mjs` from the root with Bun and agent-browser installed. It creates a temporary loopback server and a separate Chromium session. The [CI workflow](../.github/workflows/game-checks.yml) runs the same command. For focused checks, use `bun test`, `bun tools/verify-physics.mjs` and the [verifier guide](verify-physics-tool/README.md).

The AI benchmark reports update CPU time without rendering. Compare simulation outcomes across seeds and real player observations before changing difficulty. The browser campaign test forces a board clear and three losses to isolate transitions. It does not prove a human can finish the campaign.
