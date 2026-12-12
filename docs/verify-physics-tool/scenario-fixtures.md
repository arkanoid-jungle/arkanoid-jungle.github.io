# Scenario Fixtures

Scenario fixtures are JSON files stored under:

```text
test/physics-scenarios/
```

The default fixture file is:

```text
test/physics-scenarios/core.json
```

## File Shape

```json
{
  "version": 1,
  "scenarios": [
    {
      "name": "ball bounces off left wall",
      "type": "ball-step",
      "state": {},
      "input": {},
      "steps": 1,
      "expect": []
    }
  ]
}
```

`state`, `input`, and `steps` depend on scenario type.

## `ball-step`

Use `ball-step` for ball, paddle, wall, brick, shield, bottom-loss, and power-shot checks.

Example:

```json
{
  "name": "ball bounces off left wall",
  "type": "ball-step",
  "state": {
    "canvas": { "width": 900, "height": 900 },
    "ball": { "x": 18, "y": 400, "radius": 10, "dx": -12, "dy": 0 },
    "paddle": { "x": 350, "y": 837, "width": 117, "height": 18 },
    "bricks": []
  },
  "expect": [
    { "path": "ball.dx", "op": ">", "value": 0 },
    { "path": "ball.x", "op": ">=", "value": 19.9 }
  ]
}
```

Snapshot fields include:

```text
ball
paddle
bricks
events
lifeLost
```

## `paddle-step`

Use `paddle-step` for paddle movement and wall clamp checks.

Example:

```json
{
  "name": "paddle cannot move beyond left wall",
  "type": "paddle-step",
  "state": {
    "canvas": { "width": 900, "height": 900 },
    "paddle": { "x": 9.9, "y": 837, "width": 117, "height": 18, "velocity": 0 }
  },
  "input": { "leftPressed": true },
  "expect": [
    { "path": "paddle.velocity", "op": "approx", "value": 0, "tolerance": 0.0001 }
  ]
}
```

Snapshot fields include:

```text
paddle
canvas
```

## `energy-step`

Use `energy-step` for energy consumption, recovery, thresholds, and wall-protection checks.

Example:

```json
{
  "name": "energy does not drain during wall collision",
  "type": "energy-step",
  "state": {
    "currentEnergy": 50,
    "maxEnergy": 100
  },
  "input": {
    "deltaTime": 1000,
    "paddleVelocity": 8,
    "isHittingWall": true
  },
  "expect": [
    { "path": "debug.totalEnergyConsumed", "op": "==", "value": 0 }
  ]
}
```

Snapshot fields include:

```text
energy
debug
```

## Calculation Output

Assertions always record the calculated actual value in JSON mode:

```bash
bun tools/verify-physics.mjs --json
```

For calculation-heavy investigation, use verbose mode:

```bash
bun tools/verify-physics.mjs --scenario brick --json --verbose
```

Verbose output includes scenario snapshots even when assertions pass.

## Fixture Guidelines

- Keep each scenario focused on one behavior.
- Prefer exact values for deterministic outcomes.
- Use `approx` only for floating point calculations.
- Give scenarios human-readable names.
- Add failure messages only when the assertion is not self-explanatory.
- Seed randomness with `seed` if random behavior matters.
