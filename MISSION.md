# Jungle Arkanoid

Make a jungle brick-breaker where players can learn a shot, repeat it under pressure, and use it to open a path through a board. A miss should leave the player thinking “I chased that present too far” or “I caught the wrong edge.”

## The game we want to build

Serve, aim with the paddle, break a gap, and send the ball behind the bricks. Decide whether a falling present is worth abandoning the best position for the return. Clear the board and carry that skill into a new layout.

The first board should reward a deliberate shot quickly. Later boards can ask for more precision, longer rallies, and harder choices. Try changing the layout or the combination of bricks before raising speed. A beginner should be able to start without understanding every bonus.

## Boundaries for agents

- Preserve direct paddle control and predictable rebounds. Where the ball lands on the paddle should determine aim. A player should be able to repeat the same shot on a different display.
- Make pace changes intentional and legible. A level or visible effect can change speed. An ordinary bounce changes direction. When an effect ends, keep the direction the player earned.
- Keep the campaign, varied bricks, presents and energy available while improving them. Energy should reward planning and recovery. Resting or pushing against a wall should cost nothing. Preserve the AI and automated tools for testing.
- Keep the ball, paddle, brick edges, damage and drops distinguishable at playing size, even in motion. Use original jungle artwork. Keep collision boundaries consistent with the shapes players see.
- Treat removing a system, replacing the campaign, changing the default mode, or introducing a new rule for acceleration as a product decision. Describe the player benefit and trade-off before making that change.

## Room to experiment

Tune board layouts, serve angles, speed curves, energy costs, bonus timing, sound and effects. Start with one change and a way to compare it. For brick textures, try mossy stone, carved wood and gold in the same board. Test whether a player can distinguish a damaged brick from a decorative crack while following the ball.

## Where to work

The [50-level campaign](index.html) is the default game. Use the [one-board prototype](prototype.html) to compare onboarding, controls and timing. Keep the two entry points explicit when reporting results.

This file sets direction. Follow the [roadmap](docs/ROADMAP.md) for current priorities and milestone checks. The [campaign guide](docs/CAMPAIGN.md) describes mechanics and progression. Check current code and tests before relying on historical counts or tuning values. Start engine work with the [campaign baseline](docs/engine-baseline.md).

Judge changes in two ways. Use deterministic checks for repeatable outcomes. Then watch a player try to aim a second shot, explain a miss and choose whether to chase a drop. Those playtest goals are still unverified.
