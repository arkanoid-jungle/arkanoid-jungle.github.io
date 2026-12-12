# Agent Contract

Agents must use this tool when making or reviewing deterministic physics claims.

## Required Use Cases

Run the verifier when work touches:

- Ball movement
- Wall collision
- Paddle collision
- Brick collision
- Power shot behavior
- Shield behavior
- Bottom loss detection
- Paddle wall clamping
- Energy movement consumption
- Energy wall-collision protection

Do not answer "physics is correct" from code inspection alone.

## Standard Commands

Full verifier:

```bash
bun tools/verify-physics.mjs
```

Machine-readable output:

```bash
bun tools/verify-physics.mjs --json
```

Focused run:

```bash
bun tools/verify-physics.mjs --scenario wall
```

Calculation inspection:

```bash
bun tools/verify-physics.mjs --scenario paddle --json --verbose
```

Known balance question:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --level 1 --energy 50 --travel-percent 60
```

Known balance question with incoming ball deviation:

```bash
bun tools/verify-physics.mjs --question hit-ball-catch-present --level 1 --energy 50 --travel-percent 60 --ball-deviation-degrees 30
```

For balance questions, cite the reported assumptions and metrics. For `hit-ball-catch-present`, the present starts falling before the paddle hit, and movement time is only the remaining window after `metrics.ball.hitFrame`. Do not imply arbitrary pre-hit wall-bounce routing is verified unless `metrics.ball` and the assumptions match the claim.

## How Agents Should Use Results

If the verifier passes, agents may cite the exact scenario count and command.

If the verifier fails, agents should report:

- Scenario name
- Failed path
- Expected condition
- Actual calculated value
- Relevant fixture file

Do not hide failed scenarios behind summaries.

## Adding A New Physics Question

When the existing scenarios do not answer the question:

1. Add a fixture in `test/physics-scenarios/`.
2. Run the verifier.
3. Use JSON or verbose output to inspect calculated state.
4. Adjust implementation only after the fixture describes the intended behavior.

When the question is gameplay feasibility rather than isolated state correctness, prefer adding a named `--question` runner with clear assumptions and numeric metrics.

## Verification Scope

The verifier proves deterministic state transitions. It does not prove:

- Browser rendering quality
- Asset availability
- Keyboard event wiring
- Full gameplay feel
- Long-session balance

Use browser smoke testing or gameplay testing for those areas.
