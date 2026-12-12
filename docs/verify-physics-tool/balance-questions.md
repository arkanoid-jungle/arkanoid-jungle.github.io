# Balance Questions

Balance questions are named calculations for gameplay feasibility. They are not free-form prompts. They are small, explicit questions with stable assumptions and numeric output.

Use them when an agent needs to answer "can the player do this?" without estimating by hand.

## Interface Decision

The verifier keeps one CLI:

```bash
bun tools/verify-physics.mjs
```

Regression coverage stays fixture-based. Gameplay feasibility uses `--question`.

This keeps the tool simple:

- `--scenario` means run fixture scenarios.
- `--question` means answer a known balance question.
- `--json` works for both.

## Supported Question

### `hit-ball-catch-present`

Question:

```text
Can the player hit an incoming ball, then move across a configured share of the legal paddle travel range, and catch a falling present before it passes the paddle?
```

Default command:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present
```

Alias for the common level-1 case:

```bash
bun tools/verify-physics.mjs --question level1-hit-ball-catch-present
```

Override parameters:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --level 1 --energy 50 --travel-percent 60
```

Optional present start position:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --present-y 300
```

Optional incoming ball deviation from straight down:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --ball-deviation-degrees 30
bun tools/verify-physics.mjs --question hit-ball-catch-present --ball-deviation-degrees 45
```

Positive deviation means the ball is moving down-right. Negative deviation means down-left. The ball speed stays constant; the tool recalculates `dx`, `dy`, and canvas-coordinate angle.

Deviation changes the ball's vertical speed component, so it changes the ball hit frame and the remaining movement time after the hit.

The tool also reports `metrics.ball.pathWithinCanvas`. For example, a positive deviation that hits the leftmost paddle may require an off-canvas ball start unless a future routed-trajectory question models wall bounces.

## What It Calculates

The question reports:

- incoming ball `x/y`
- incoming ball `dx/dy`
- incoming ball angle
- incoming ball deviation from vertical
- whether the incoming ball falls straight
- ball hit frame
- whether the pre-hit ball path stays inside the canvas
- present position at ball hit
- paddle position at ball hit
- required paddle travel
- total present fall window
- available movement time after ball hit
- required speed
- actual paddle speed at starting energy
- observed max paddle speed
- observed average paddle speed
- simulated travel time
- energy remaining after movement
- time margin or distance shortfall

## Current Default Assumptions

For `level1-hit-ball-catch-present`:

- level: `1`
- starting energy: `50%`
- travel distance: `60%`
- field definition: legal paddle-center travel range
- incoming ball model: same-start-height descent with configurable deviation from straight down
- incoming ball deviation: `0` degrees
- time starts when the present spawns and the incoming ball starts falling
- movement starts only after the ball reaches the paddle
- ball and present start at the first row brick-center spawn height
- latest catch time is the last frame before present top passes paddle bottom
- runtime command is Bun

The question does not simulate wall bounces or arbitrary pre-hit routing. It assumes a straight pre-hit ball descent from the present spawn height to the paddle hit point. If routed ball paths matter, add a more specific trajectory question.

## Why Field Means Paddle-Center Range

The request says "60% of the field width." The tool defines this as 60% of the legal paddle-center travel range, not raw canvas width.

Reason: the player controls paddle center movement, and walls plus paddle width reduce reachable travel. This produces a feasibility answer about actual playable movement.

The default spawn height comes from the same [brick layout](../../js/brick-layout.js) as the campaign. The actual opening gift is on a lower row. The [campaign run check](../../test/campaign-run.browser.js) exercises that catch.

## Example Output

```text
PASSED hit-ball-catch-present: feasible
Level: 1
Starting energy: 50%
Incoming ball: start=(68.4, 136), hit=(68.4, 827), dx=0, dy=4.5, angle=90 deg, deviation=0 deg
Ball hit frame: 153.555556; path within canvas: true
Paddle at ball hit: center=68.4 px, x=9.9 px
Required paddle travel: 457.92 px (60% of legal paddle-center travel range)
Total present fall window: 3.804233 s (228.253968 frames)
Present at ball hit: top=619.7 px, bottom=649.7 px
Available movement time after hit: 1.244974 s (74.698413 frames)
Required speed: 6.130251 px/frame (367.815045 px/s)
Actual paddle speed at start: 10 px/frame (600 px/s)
Observed max paddle speed: 10 px/frame
Observed average paddle speed: 7.701667 px/frame
Simulated travel time: 1 s
Energy remaining after movement: 55.18625 (42.450962%)
Time margin: 0.244974 s
```

## JSON Output

Use JSON when an agent needs exact machine-readable values:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --json
```

The JSON result includes:

- `passed`
- `answer`
- `assumptions`
- `metrics`
- `metrics.ball`
- `metrics.availableMovementFrame`
- `metrics.totalCatchWindowSeconds`

Agents should cite concrete metric paths rather than paraphrasing from memory.
