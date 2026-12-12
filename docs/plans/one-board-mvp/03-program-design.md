# Program Design: Jungle Arkanoid one-board MVP

## Files

| Path | Change |
| --- | --- |
| `js/ball-physics.js` | Extract the ball geometry from the live campaign path. No imports, effects, or level state. |
| `js/Game.js` | Call the shared geometry in the same order. Keep the campaign's paddle bounce formula, shield order, power shot, brick damage, sound, and timing intact. |
| `js/one-board.js` | Own the authored board and implement the in-memory run. This module imports only the shared geometry. |
| `js/mvp.js` | Wire the public page. Own input, the fixed-step frame clock, drawing, and DOM feedback. |
| `index.html`, `css/mvp.css` | Implement the approved screens and fit the square board to both viewport axes. Keep the status and native buttons separate from the canvas. |
| `dev.html`, `.gitignore` | Preserve the current entry page and browser logging hook for the old campaign and tools. Allow `dev.html` past the root-file ignore rule. Leave `js/main.js`, `css/style.css`, and existing config files in place. |
| `test/one-board.test.js`, `test/fixtures/one-board-win.json` | Bun regressions and a reusable input trace from an untouched board. The trace rows are `[paddleTargetX, ticksToHold, remainingBricks]`, with `null` for no input. Run the existing physics verifier unchanged for the campaign. |
| `test/one-board.browser.js` | Drive the real page with the same win trace, repeated loss/replay cycles, and a controlled animation clock. Check actual mouse and keyboard events separately. |
| `README.md` | Document how to serve the game, open the developer page, and run both test commands. |

## Types and signatures

These declarations are a review aid; the implementation stays in JavaScript. No public game object, alternate physics loop, or mutable configuration shared between runs.

```ts
// js/ball-physics.js
type Bounds = { width: number; height: number };
type Rect = { x: number; y: number } & Bounds;
type Ball = { x: number; y: number; radius: number; dx: number; dy: number };

export function sideWallInset(width: number): number;
export function moveBall(ball: Ball, bounds: Bounds): 0 | 1 | 2;
export function hitsPaddle(ball: Ball, paddle: Rect): boolean;
export function paddleHitOffset(ball: Ball, paddle: Rect): number;
export function hitsBrick(ball: Ball, brick: Rect & { destroyed: boolean }): boolean;
export function bounceOffBrick(ball: Ball, brick: Rect): boolean;
export function isBallLost(ball: Ball, bounds: Bounds): boolean;

// js/one-board.js
type BrickLayout = Rect & { marked: boolean };
type Brick = BrickLayout & { destroyed: boolean };
type BoardDefinition = Bounds & {
  bricks: readonly Readonly<BrickLayout>[];
  paddle: Readonly<Rect>;
  lives: number;
  ballRadius: number; ballSpeed: number; paddleSpeed: number; maxBounceRadians: number;
  dropSize: number; dropSpeed: number; wideScale: number; wideDurationTicks: number;
};
type Run = {
  phase: 'ready' | 'playing' | 'won' | 'lost';
  lives: number;
  ball: Ball;
  paddle: Rect;
  bricks: Brick[];
  drops: Rect[];
  wideTicks: number;
};
type TickEvents = { brick?: Brick; caught?: true; missed?: true };

export const BOARD: Readonly<BoardDefinition>;
export function createRun(): Run;
export function serve(run: Run): boolean;
export function tick(run: Run, targetX: number | null): TickEvents | undefined;
```

`moveBall` returns the number of wall contacts so the campaign can retain its existing sound calls. `bounceOffBrick` moves the ball out of the brick and reports whether it resolved overlap. Only the caller breaks the brick. `paddleHitOffset` is the horizontal offset as a share of the paddle's half-width; the campaign keeps its current formula, while the MVP maps it to an angle and uses sine/cosine to keep speed constant.

### Authored board: starting values to verify

World: 900 × 900. Start with a centered 132 × 18 paddle at y=837, a radius-10 ball, three lives, a straight-up serve at 5.5 px/tick, and up to 7 px/tick of travel for either input method. Paddle edge contacts turn the ball up to 60° left or right from vertical. A present falls from its brick center at 4.5 px/tick, is 30 × 30, and widens the paddle around its center by 40% for 480 ticks (8 seconds). Keep the paddle in bounds through resize and expiry. The test target is the behavior, not these draft values.

| Brick top y | Brick center x, left to right (`◆` drops a present) |
| --- | --- |
| 192 | 150, 300, 450, 600, 750 ◆ |
| 255 | 225, 375, 525, 675 |
| 318 | 225, 450 ◆, 675 |

All 12 bricks start at 128 × 36, one hit each. Read them in table order if a tick encounters more than one candidate. A marked brick drops once; nothing rolls for a drop or durability. A player can choose to serve from another position; the opening guarantee applies to the untouched center serve.

## Call stack and visible states

1. **Play / Play again** → create fresh state → clear old input and presentation → show a ready run with the ball docked. No animation loop or event listeners are added on replay.
2. **Serve** → `serve(run)` → launch upward from the current paddle position. It is a no-op unless ready. Let native buttons handle their own Enter/Space activation; a page Space shortcut calls the same action, ignoring browser key repeats and events from interactive controls. Play never doubles as Serve. Arrows override the mouse while held; pressing both holds the paddle. A pointer target comes from a new move over the canvas, converted from its current CSS rectangle. Clear stale movement on resize, blur, visibility change, and replay.
3. **Frame** → accumulate time at 60 ticks/s, max five ticks of catch-up → sample the held inputs → `tick` → render. Discard elapsed time while hidden and rebase on return. Record hits/catches while consuming ticks so they are not lost when more than one tick runs before a paint.
4. **Tick** → expire old widening, move and clamp the paddle, then dock the ball if ready. If playing, move the ball/walls, reflect off the paddle, and resolve the first brick hit. Start a drop on a marked break. Update and collect drops against the current paddle, refreshing rather than stacking the bonus. A catch cannot retroactively save a ball that already passed the paddle in that tick. A ball below the field costs one life; clear drops and widening, center the paddle, and dock a new ball if lives remain. A miss takes precedence over a same-tick catch. A final brick hit ends the run immediately; no last drop needs to be collected.
5. **Present state** → show remaining bricks and lives; flash a broken brick, label an active wider paddle, and show a short miss message. Diamond shapes distinguish marked bricks and drops without relying on color. Focus the next primary action when ready or on a result, and announce catches, misses, and outcomes without announcing every frame. Disable the serve action during flight. Show distinct win/loss copy and keep replay one action away.

The approved mockups are the visual reference. A returning player finds Play where they formerly had a Space prompt, can still use Space, and finds Serve and Play again where the old page offered only canvas instructions. This is a walkthrough to test, not yet observed runtime behavior. The new page keeps the whole square and controls visible at 1280×800 and 960×640; mobile controls remain out of scope.

## Test plan

Write the failing assertions before implementing each slice. Test actual `tick` and `serve`, not an imitation of the ball or drop math. For balance and completion, record input sequences from fresh state; no repositioning the ball, moving a drop, removing bricks, or setting lives during those runs. Use staged state only for isolated edge and timer tests.

| Case | Assertions and evidence |
| --- | --- |
| `ready and serve` | A fresh run is centered, with 12 bricks and three lives; idle ticks change nothing. Left/right inputs move and clamp as expected with no stamina. A serve uses the authored speed and breaks the opening marked brick within 180 ticks. A second serve during flight doesn't redirect it. |
| `paddle aim` | Real contacts at left, center, and right send the ball up and left, straight up, or up and right. Speed magnitude stays constant over those bounces. |
| `marked drops and widening` | The default rally catches the first drop and returns the ball without losing a life. Ordinary bricks spawn nothing. A marked brick drops once. A missed drop leaves play. A catch widens; a second catch refreshes without increasing width. At expiry the original width returns, including near both walls. |
| `later drop: catch, skip, or lose the return` | Save a catch-and-return trace and a fork from the same later-drop state: take the drop and return at full speed but lose the ball, or skip it and save the ball. Record travel distances and ticks to catch and return. Check a delayed start on the successful route for reaction margin; an exact single-tick route is not an acceptable success case. |
| `win, miss, loss, replay` | Clear the board from a fresh run, with presents optional. Separately miss three balls; intermediate misses keep broken bricks but clear transient state and dock exactly one ball. Ticks and Serve can't advance either terminal state. Repeat replay from both outcomes and verify a clean board, three lives, default width and no drops or effects. |
| `legacy regressions` | `bun tools/verify-physics.mjs` must keep all nine existing scenarios passing. Smoke-test `dev.html` start and AI/demo/test access without requiring a campaign playthrough. |
| `browser integration` | Serve locally and drive the public page with real keyboard and mouse events: verify focus, one press per action, visible feedback, first-hit time, both viewports, and pointer-to-paddle mapping. Compare board state after equal elapsed game time fed at 30 Hz and 144 Hz, allowing one tick at a frame boundary. Simulate a hidden-to-visible gap with a held arrow; verify the first visible frame makes no catch-up move and the released key isn't stuck. Check public assets, console errors, and absence of legacy config/logger/tool requests. |
| `new-player replay` | Not an automated test. Run the [uncoached five-player test](01-product.md#success-metric) and report the replay count and what players understood. |

## Least confident decisions

1. The later drop may be too easy to reach or too punishing. Tune brick placement, fall speed, and paddle travel speed together if the actual input traces lack a fair return window. Don't fix it by disabling the ball or relying on the legacy balance question.
2. A straight center return is predictable but can loop once the center lane is clear. Verify the short board can be cleared with understandable off-center contacts; test whether new players discover this before adding aim aids.
3. The shared collision extraction must not silently change campaign bounce angles, contact ordering, or side effects. Keep that diff mechanical and run the original verifier after the extraction rather than waiting until the MVP is complete.
