# Jungle Arkanoid roadmap

[Mission](../MISSION.md) · [Campaign engine measurements and repair plan](engine-baseline.md) · [The Sun Gate visual design](visual-design.md)

Build toward a moment a player wants to repeat. They spot a narrow gap in a mossy wall, aim a return through it, hear the bricks break behind the wall, then decide whether to chase the falling present before the ball comes back. Every phase should make that moment easier to read, more satisfying to execute, or more interesting to replay.

## Current position

Phases 1 and 2 have passed the local automated checks. The [campaign](../index.html) now has a [playable specialty and bonus progression](CAMPAIGN.md), ten opening lessons and four chapters of remixes. [prototype.html](../prototype.html) hosts the one-board experiment. See [architecture](ARCHITECTURE.md) and [measurements](engine-baseline.md).

**Next step** — Playtest the opening boards with new players. Check whether they can aim a second shot, recognize the gold leaf, and explain when to skip a gift. Compare human runs with the [paddle measurements and AI results](paddle-balance.md) before tuning durability, regeneration or speed. After the header adjustment, the AI cleared five of ten level 50 boards within ten simulated minutes. The remaining five cleared within 11 min 27 s in extended replays. No human replay or readability results have been collected.

## Milestones

| Phase | Deliverable | Evidence needed to advance |
| --- | --- | --- |
| 1 · Foundation | One human serve path and repeatable campaign tests | Each input produces the same launch count, state and vectors as before extraction. Existing checks stay green. |
| 2 · Physics | Fixed simulation clock, shared launch rules, predictable rebounds and temporary effects | The [baseline experiments](engine-baseline.md) become regression tests. Equal simulated time gives equal travel across refresh rates. Ordinary returns preserve speed and Slow Ball expiry preserves heading. |
| 3 · Balance | A short sequence of campaign boards that teach aiming, opening a gap and weighing a risky catch | Watch new players attempt a deliberate second shot. Record where they miss, whether they can explain why, and when energy changes their decision. Verify both catching and skipping a drop can be viable. |
| 4 · Jungle identity | One playable board with original textures, damage states, hit sounds and effects | Compare it with the plain board at normal speed and small window sizes. Players can follow the ball, recognize damage and anticipate which bricks will break. Revise before producing the full asset set. |
| 5 · Polish and replay | A complete run from first serve through progression, loss and restart | Test supported controls, pause and resume, sound settings and repeat runs. Observe unprompted retries and collect reasons for stopping. Record the evidence before choosing the default experience. |

## How to judge the result

Use one representative campaign board throughout development. Record the layout, settings, input method and build with each comparison. Keep a short replay or a reproducible input sequence when a shot surprises a player. Check the same shot after each repair.

For an initial playtest, borrow the [prototype's proposed target](plans/one-board-mvp/01-product.md) of three out of five new players choosing another run within 30 seconds. Record campaign and prototype results separately. This small sample is a starting point for investigation. Ask what players wanted to try differently on the next run.

## Keeping the plan useful

At each milestone, update the current position and next step here. Link the tests, playtest notes or decision that supports the change. Record what remains uncertain. Keep durable game principles in the mission and technical details in the relevant subsystem document. Revisit priorities when player observations contradict the plan.
