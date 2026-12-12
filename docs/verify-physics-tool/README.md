# Physics Verifier Tool

The physics verifier is a deterministic CLI tool for checking Jungle Arkanoid physics with real game code. It exists so agents and humans do not guess whether a physics change is correct.

Run it with Bun:

```bash
bun tools/verify-physics.mjs
bun tools/verify-physics.mjs --json
bun tools/verify-physics.mjs --scenario wall
bun tools/verify-physics.mjs --question hit-ball-catch-present
```

## Problem It Solves

Physics bugs are easy to misread by visual inspection. A ball may appear to bounce correctly while the internal state is wrong, or an agent may infer behavior from code without proving it.

This tool turns physics questions into executable scenarios:

- Given this ball, paddle, brick, shield, or energy state
- Run the real game update code
- Return the resulting state
- Assert exact invariants

The tool is the source of truth for deterministic physics checks.

## Current Capabilities

The verifier currently covers:

- Ball bounce against side walls
- Campaign header rebound, travel away from the ceiling and simultaneous top-corner contact
- Paddle bounce direction
- Brick collision and destruction
- Power shot brick destruction without bounce
- Shield bounce before bottom loss
- Bottom loss detection
- Paddle wall clamping
- Energy no-drain protection during wall collision

Scenario fixtures live in:

```text
test/physics-scenarios/*.json
```

## Verification And Calculation

The primary job is verification, but it also provides calculation data. In JSON output, each assertion includes the actual calculated value. On failures or with verbose runs, the scenario snapshot exposes calculated state such as ball position, velocity, brick destruction state, energy state, and event counters.

Use it when asking questions like:

- What velocity does this paddle hit produce?
- Did this brick collision invert the correct axis?
- Did this wall collision consume energy?
- Where did the ball end up after one update step?
- Can level 1 support a hit-ball-then-catch-present movement window?

## Related Docs

- [Architecture](./architecture.md)
- [Balance Questions](./balance-questions.md)
- [Scenario Fixtures](./scenario-fixtures.md)
- [Agent Contract](./agent-contract.md)
- [Upgrade Guide](./upgrade-guide.md)
