# Architecture

The verifier is intentionally small. It is a CLI wrapper around real game modules, fixture-driven scenario runners, and a generic assertion engine.

## Runtime Flow

```text
fixture JSON
  -> CLI selection/filtering
  -> game module imports
  -> scenario runner
  -> snapshot calculation
  -> assertion evaluation
  -> human or JSON report
```

Named balance questions use the same module import and calculation layer:

```text
question name + options
  -> real config/module loading
  -> deterministic simulation/calculation
  -> pass/fail feasibility answer
  -> numeric explanation
```

## Main Components

### CLI Runner

File:

```text
tools/verify-physics.mjs
```

Responsibilities:

- Parse flags
- Load fixture files
- Select scenarios by name or regular expression
- Route known balance questions
- Run scenarios
- Print human or JSON output
- Exit non-zero on failure

### Browser-Compatible Runtime Layer

The game is browser-first, so the verifier installs minimal browser stubs:

- `Image`
- `fetch`
- `performance`

`fetch` reads local project files such as config JSON. Network fetches are blocked so scenarios stay deterministic.

### Game Module Import Layer

The verifier imports real game modules:

- `js/Game.js`
- `js/Ball.js`
- `js/Brick.js`
- `js/Paddle.js`
- `js/EnergySystem.js`

Under Bun, modules are imported directly from file URLs. The fallback data-module loader is kept for runtimes that need import rewriting.

### Scenario Runners

Supported scenario types:

- `ball-step`
- `paddle-step`
- `energy-step`

Each runner creates only the minimum application shell required to call real game logic. For example, `ball-step` creates a fake `Game` object and calls `Game.prototype.updateBall` with real `Ball` and `Brick` instances.

### Balance Question Runners

Supported question:

- `hit-ball-catch-present`

Question runners load real level and energy config, construct real `Paddle`, `EnergySystem`, and `Present` objects, then simulate or calculate the gameplay window. They expose assumption metrics for simplified setups, such as incoming ball trajectory, configurable trajectory deviation, hit frame, and remaining movement time after the hit.

### Snapshot Builder

Each scenario produces a snapshot. The snapshot is both:

- the calculated state after the scenario runs
- the object that assertions read from

Example fields:

```text
ball.x
ball.y
ball.dx
ball.dy
paddle.x
bricks[0].destroyed
events.destroyedBricks
energy.currentEnergy
debug.totalEnergyConsumed
```

### Assertion Engine

Assertions read snapshot paths and compare actual values with expected values.

Supported operators:

```text
==
!=
>
>=
<
<=
approx
truthy
falsy
```

## Interaction With The Application

The verifier does not run the full browser game loop. It imports application modules and calls targeted update methods with controlled state.

This gives the tool three useful properties:

- It tests real implementation behavior, not a duplicated physics model.
- It is deterministic and fast.
- It can calculate intermediate physics outcomes without canvas rendering.

## Design Boundary

Use this tool for deterministic physics and state transition checks.

Use browser smoke testing for:

- Rendering
- Input wiring
- Asset loading
- Full-screen gameplay behavior

The verifier and browser testing should complement each other.
