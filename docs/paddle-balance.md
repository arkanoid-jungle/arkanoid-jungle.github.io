# Campaign paddle, battery and AI

The paddle should reward a short, deliberate sprint followed by a rest. A player should sometimes let a gift go to save the next return. Judge the controller by whether it recognizes that choice and can finish a board under the same rules as a keyboard player.

## What the paddle can reach

The campaign runs 60 simulation steps per second. A 117 px paddle on the 900 px board has 763.2 px of center travel between the walls. [Paddle](../js/Paddle.js) uses these keyboard rules from [energy-config.json](../config/energy-config.json), with speed multiplier `m`.

- A held direction adds or subtracts `0.35 × m` px/step each step. Release halves velocity. Clamp velocity to ±`10 × m` before moving, then clamp position to the walls.
- At full speed from rest, step 29 reaches the 600 px/s cap. For the first 28 steps, distance is `0.35 × n × (n + 1) / 2` px. After that it is `142.1 + 10 × (n − 28)` px while the cap stays unchanged and the path is clear.
- That gives 262.1 px in 40 steps. At a constant half-speed penalty both acceleration and cap halve, giving 131.05 px. Releasing at 10 px/step still carries the paddle almost 10 px. Holding the opposite key takes 29 steps to reverse from 10. Brake early.

For a save, aim for a reachable point within the paddle's contact area. For a gift, count the time until overlap ends and check the route back to the ball. A speed cap alone overestimates travel from rest and after direction changes.

## Battery model

[EnergySystem](../js/EnergySystem.js) uses 130 units. Let `q = charge / 130`. The table uses [level settings](../config/level-difficulty.json) at normal difficulty without active bonuses.

| Level | Full movement drain C, units/s | Empty recovery R, units/s | Slow at or below | Efficient at or above |
|---|---:|---:|---:|---:|
| 1 | 12 | 54 | 25% | 65% |
| 25 | 19.2 | 43.2 | 37% | 77% |
| 50 | 26.7 | 31.95 | 40% | 80% |

Movement intensity uses the larger of absolute keyboard velocity and half the mouse influence. Above 0.1, drain per step is `C × min(intensity / 8, 1) × factor / 60`. The factor is 0.65 in the efficient band, 0.85 in the slow band and 1 otherwise. Wall protection forces recovery. At rest add `R × (1 − q)^1.5 / 60` per step. Charging slows near full, so 80% is a more useful benchmark than 100%.

The slow band sets `m = 0.5`. Above it each step recovers 5% of the remaining speed gap. Starting from half speed, `m = 1 − 0.5 × 0.95^n` after n consecutive updates above the threshold. It takes 32 updates (0.53 s) to recover 90% of maximum speed. A controller planning an immediate sprint must account for this delay.

### Measured charge and recovery

These are separate browser measurements with the real energy system, one update per 1/60 s. For drain, supply a constant velocity of 8 with no wall contact until the speed penalty begins. For each rest test, initialize the stated charge and supply zero movement. The sustained drain case isolates the battery, since a real paddle would reach a wall much sooner.

| Level | Full to slow | Rest from 10% to above slow | Rest from 10% to 95% speed | Rest from slow threshold to 80% charge |
|---|---:|---:|---:|---:|
| 1 | 611 steps · 10.18 s | 29 · 0.48 s | 73 · 1.22 s | 312 · 5.20 s |
| 25 | 307 · 5.12 s | 75 · 1.25 s | 119 · 1.98 s | 352 · 5.87 s |
| 50 | 207 · 3.45 s | 116 · 1.93 s | 160 · 2.67 s | 461 · 7.68 s |

On level 50 a paddle starting at 10% needs 2.67 s of uninterrupted rest to regain 95% speed. A vertical ball from the first row reaches paddle contact in 1.36 s. Save charge before the descent. Waiting for the ball to turn can leave too little time to recover and reposition.

## A gift the AI should skip

Run `bun tools/verify-physics.mjs --question hit-ball-catch-present --level 50 --energy 100 --travel-percent 60`. Vary level and starting energy as below. The ball descends vertically from first-row height while a gift is already falling. The stationary paddle starts moving at ball contact. The requested center travel is 457.92 px. Shortfalls are expected for infeasible routes.

| Level | Time left after contact | At 100% or 50% initial charge | At 10% initial charge |
|---|---:|---:|---:|
| 1 | 1.245 s | Reached in 1.000 s | 156.87 px short |
| 25 | 0.829 s | 105.82 px short | 281.87 px short |
| 50 | 0.660 s | 205.82 px short | 331.87 px short |

On level 50, the ball travels at 510 px/s and the gift at 357 px/s. The route requires an average 693.39 px/s, above the 600 px/s cap even with instant acceleration. Extra battery capacity cannot solve this route. Earlier positioning, a closer gift or a different return can change the outcome. This test describes one route, not every possible catch.

## A gift the AI can safely catch

The [collision check](../js/Present.js) needs overlap on both axes. With a 117 px paddle centered at 450 and a 30 px gift centered at 528, the center distance is 78 px. The gap between edges is only `78 − (117 + 30) / 2 = 4.5` px. The edges must cross, so aim slightly beyond the gap.

In a level 50 browser probe the falling gift crossed the paddle's height on steps 6–13. The [planner](../js/ai-planner.js) aimed for the ball and missed the gift. Five right-key steps from rest moved 5.25 px and allowed a catch on step 6. Both routes returned the ball on step 26.

**Design proposal.** Search the whole vertical overlap window. For each candidate catch step, consider the nearest reachable paddle position inside the overlap interval. Carry its velocity and charge forward and reject routes that cost the return. Compare safe routes by gift value, charge spent and lost aiming opportunity. Keep the current deterministic controller as a reference. Human replays could later inform how to rank those safe choices.

## Measuring an AI clear

Run `bun tools/clear-benchmark.mjs` for the campaign controls and late boards. Run `bun tools/clear-benchmark.mjs --case 50:42` for a single replay. Start each board fresh with three lives and the default AI. Count a clear only after the board finishes. Death and timeout at 36,000 steps (ten simulated minutes) are separate outcomes. These runs exercise game updates without measuring rendered frame rate.

Before the controller change, seeds 1, 7, 42, 314 and 2026 all ended in defeat on level 50 after 1,051–1,752 steps (17.5–29.2 s). At the beginning of the final stable prediction window for each miss, eight of 15 had the full speed multiplier and only three were at or below 40% charge. For 13 of the 15 misses there was no active gift at paddle crossing. Raising capacity alone would leave the positioning problem unresolved.

### Campaign ceiling at y=90

The first brick row starts at y=126, leaving 36 units above it. In 10 fresh level 50 starts, the AI lost four lives in total with both the original and revised geometry. The original cleared eight boards within 36,000 steps. The revised layout cleared five within that limit. All five remaining boards cleared in extended replays, with the last clear at 41,189 steps (11 min 26.5 s). The narrower top lane changes rebound paths and can lengthen the endgame. This comparison uses the same AI strategy and player speed limits.

The five standard seeds were 1, 7, 42, 314 and 2026. The extra seeds in this comparison were 3, 11, 99, 512 and 4096. To repeat an extended run, use `bun tools/clear-benchmark.mjs --case 50:99 --steps 54000`.

### Results on the same five seeds before the header boundary change

| Board | Previous clears | New clears in 10 min | Deaths | Timeouts |
|---|---:|---:|---:|---:|
| 1 | 5 | 5 | 0 | 0 |
| 25 | 0 | 5 | 0 | 0 |
| 50 | 0 | 3 | 0 | 2 |

Level 50 finished in 30,866, 30,836 and 30,518 steps on seeds 42, 314 and 2026 respectively. Seeds 1 and 7 had eight and three breakable bricks left at the cutoff. A separate `bun tools/clear-benchmark.mjs --case 50:1 --case 50:7 --steps 54000` run cleared them in 37,195 and 36,994 steps (10 min 20 s and 10 min 17 s, rounded). Seed 314 lost one life. The others retained three lives. These are isolated starts. A full campaign and human play can produce different results.

Independent review repeated those five seeds and added 17, 91, 2718, 65537 and 104729. Six of ten cleared within ten minutes. Seeds 17 and 91 cleared in 37,711 and 36,366 steps on extended replay. Across all ten starts, three lives were lost and no run ended in defeat. The slowest clear took 10 min 28.5 s. The previous controller's results come from the recorded pre-change run.
