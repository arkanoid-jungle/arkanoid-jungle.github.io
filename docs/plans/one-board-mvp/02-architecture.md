# Architecture: Jungle Arkanoid one-board MVP

## Fit

Keep the collision code that works. Give the public game its own small run model and put the existing campaign and developer tools behind a separate static entry page. Select the experience at the page entry, not with MVP flags throughout the old game.

| Owner | Responsibility |
| --- | --- |
| One-board run | Own the authored board, paddle and ball, three lives, deterministic drops, widening timer, and ready/playing/won/lost transitions. Accept input and advance one fixed tick without browser APIs, wall-clock time, or randomness. |
| Shared ball physics | Extract geometry from the live path in `js/Game.js`: wall and paddle contact, brick overlap and bounce, and bottom loss. Both runs use those helpers. Leave shield, power shot, and other campaign side effects in `Game`; don't use the separate `Ball.update()` implementation. The MVP sets bounce direction from paddle contact and preserves the authored speed. |
| Public page | `index.html` loads a small browser adapter for input, frame timing, Canvas drawing, and the DOM controls and status. Reuse the tracked jungle artwork. Draw from run state without advancing it; keep Play, Serve, Play again, and the HUD outside the canvas. |
| Developer page | `dev.html` loads the existing `js/main.js` and canvas, including optional local logging and `.env.js` debug configuration. Keep campaign generation, AI, demo, and AutoTester there. The public page neither imports nor starts those systems. |

A mode flag inside the current `Game` would save an entry page but would put the new rules inside the same coupling we are trying to avoid. `Game` constructs the campaign, energy, AI and test systems together; `LevelManager` couples a broken brick to a random drop and a cleared board to the next level. Preserve those paths instead of rewriting them or adding mode branches to each of them.

## Endpoints

None. `index.html` and `dev.html` are static pages served over HTTP. The developer page is a separate entry, not an access-control boundary.

## Data

No persistence or new schemas. One authored board definition in game source owns brick positions and marked drops, playfield dimensions, serve speed, paddle speed, and bonus timing. The current run is in memory only. Do not read the generated campaign config or legacy stamina settings to start or tune the MVP. A replay creates fresh state from the same definition.

## Flow

1. Play and Play again create a fresh run in the ready state. Serve uses one action for mouse and keyboard and one board-defined speed. It is accepted only when the ball is ready.
2. The page maps mouse position into the fixed 900 × 900 board; keys and mouse share a maximum paddle travel speed. Nothing moves the paddle until a player supplies movement input. The browser converts animation frames to 60 simulation ticks per second; cap catch-up and discard time while the tab is hidden. Drawing rate does not set game speed.
3. One tick moves the paddle, then advances the ball through shared collision geometry. The run treats a broken marked brick as a guaranteed drop. A catch refreshes one width bonus; the timer and fall distance advance in the same game time as the ball.
4. A miss clears drops and widening while keeping the remaining bricks. The last miss ends the run; the last brick ends it as a win. Terminal runs stop advancing. The page renders hit/catch/miss feedback and exposes the next action without rebinding input or starting a second loop.

## External

None for the public game: only local modules, styles, and tracked artwork. The pre-existing localhost logging hook stays on the developer page; it must not be a public-page dependency. No new package, service, or build step.

## Verification boundaries

- **Legacy physics:** run `bun tools/verify-physics.mjs` against the extracted geometry. Preserve all nine existing checks, including shield, power shot, and energy-wall behavior. Smoke-test the separate developer page; do not make a full campaign audit a release dependency.
- **New rules and balance:** use `bun test` to drive the same run and ticks used by the browser. Reproduce the safe catch, a catch-and-save route, the risky catch versus skip decision, a full win, and a three-miss loss with scripted inputs from the authored board. Do not use the legacy straight-descent balance question as evidence for this board.
- **Public integration:** test the real page with keyboard and mouse at normal and small desktop sizes. Check elapsed time to first hit, resize mapping, behavior across frame rates and after tab suspension, readable feedback, retry state, and runtime/asset errors. Confirm that the public page never loads the developer tooling.
- **Player value:** the [uncoached replay test](01-product.md#success-metric) stays separate from automated correctness checks.
