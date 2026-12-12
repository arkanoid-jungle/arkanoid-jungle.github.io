# Upgrade Guide

This guide explains how to extend the verifier without turning it into a second game engine.

## Core Rule

Use real game modules whenever possible. The verifier should orchestrate scenarios, not duplicate physics.

Good:

- Call `Game.prototype.updateBall`
- Construct real `Ball`, `Brick`, `Paddle`, or `EnergySystem` instances
- Stub only unrelated systems such as audio and visual effects

Avoid:

- Reimplementing collision rules in the verifier
- Adding browser rendering requirements
- Encoding broad gameplay expectations in one large scenario

## Adding A Scenario Type

1. Add a case to `runScenarioByType`.
2. Implement `run<Thing>Scenario`.
3. Build the smallest fake application shell needed.
4. Return a compact snapshot.
5. Add fixture examples.
6. Run:

```bash
bun tools/verify-physics.mjs
```

## Adding Calculated Outputs

Calculated outputs belong in snapshots.

Examples worth adding:

- collision side
- pre-step and post-step speed
- speed magnitude
- angle after paddle hit
- closest collision candidate
- energy delta
- brick durability delta

Keep snapshots stable. Agents and future tests may depend on path names.

## Adding Assertions

Prefer direct invariants:

```json
{ "path": "ball.dy", "op": "<", "value": 0 }
```

Use approximate comparisons for floating point values:

```json
{ "path": "ball.speed", "op": "approx", "value": 12, "tolerance": 0.001 }
```

If a useful operator is missing, add it in `compare`.

## Suggested Future Features

High value upgrades:

- `trajectory-step`: calculate a multi-step ball path.
- `sweep-collision`: detect high-speed tunneling through bricks.
- `paddle-angle`: report outgoing bounce angle and speed.
- `level-sample`: load real level brick layouts and run deterministic shots.
- `calculate` mode: emit snapshots without requiring assertions.
- More `--question` balance checks for known gameplay feasibility questions.
- JSON schema validation for fixtures.

## Acceptance Checklist

Before considering an upgrade complete:

- The new scenario uses real game code.
- Existing scenarios still pass.
- New fixtures are focused and deterministic.
- JSON output includes useful actual values.
- Documentation is updated if the fixture contract changes.

Run:

```bash
bun tools/verify-physics.mjs
bun tools/verify-physics.mjs --json
```
