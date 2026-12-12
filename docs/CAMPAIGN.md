# Jungle Arkanoid field guide

Open [the campaign](../index.html) over HTTP and press **G**. Each board in the guide opens a fresh practice run at that level. Its preview shows one possible layout. Random tiles can differ on replay.

## Progression

The opening asks players to aim, then plan the return, then change the board. Levels 1–8 each add one drop to the pool. The first unmarked break on that level demonstrates the new gift. A gold leaf always drops a wider paddle. Catching a gift activates it for the current run. Missing one never blocks a level.

| Level | Learn to | New gift and reason |
| --- | --- | --- |
| 1 · First gift | Return a straight serve and catch the marked drop | Expand Paddle makes the next return easier |
| 2 · Stone steps | Read hit counters and aim through gaps | Energy Boost helps recover after repositioning |
| 3 · Side paths | Decide whether to chase the side gifts | Shield saves one missed return |
| 4 · TNT grove | Hit one marked charge to break a cluster | Multi Ball opens several paths in one rally |
| 5 · Glass house | Predict where a ball goes after it pierces glass | Power Shot can pierce a reinforced target |
| 6 · Mist garden | Track a faint outline before it lights up | Bonus Points rewards a detour without changing the shot |
| 7 · Sun gate | Strike the distant amber sun to clear the bars | Energy Free supports the sprint back across the board |
| 8 · Gravity well | Offset the pull of a blue ring | Slow Ball buys time to read the curve |
| 9 · Repulsion | Use a violet ring to steer away from its center | Practice with the full pool |
| 10 · Temple vault | Combine the sun switch, glass and TNT | Choose between opening a lane and clearing a cluster |

Levels 11–50 rotate ten layouts per chapter. The order of challenges is TNT, glass, gate, pull, mist, push, an unmodified board, glass, another unmodified board and a vault. The switch and field swap sides each chapter. Grid size and durability rise with the campaign. Later mist boards add reinforced hidden panes.

## Reading the board

| Mark | Rule | Counterplay |
| --- | --- | --- |
| Jade, bronze, gold, crystal | Standard, metal, gold and diamond bricks reflect the ball. Level caps and bonuses can change durability. | Use the remaining-hit badge. No number means one hit on a breakable tile. |
| Living leaf | A regenerating brick may return after destruction. | Clear a pocket and finish nearby targets before it regrows. |
| Red bundle / TNT | Both explode when destroyed. Only bundles marked TNT can chain. Each blast takes one hit from bricks whose centers are in range. Gates and unmarked bundles resist it. | Aim at the marked bundles in a cluster. Overlapping blasts can finish a reinforced tile. |
| Cyan pane / double rim | The last hit passes through. Reinforced panes bounce the first hit. | Follow the ball past the last pane. |
| Dashed violet outline | Mist glass reveals itself near the ball. A double rim indicates reinforcement. | Use the outline to plan a shot before the reveal. |
| Bars / amber sun | Gates reflect even Power Shot and resist blasts. Breaking the exposed switch removes all matching gates. Gates award no points and do not count toward the clear. | The switch sits on the lowest row, reachable without a gift. |
| Blue / violet rings | A local sideways pull or push bends the heading and preserves speed. The center line has no sideways force. | Cross off-center to bend a shot or aim through the center to keep a straight serve. |

### Reading a blast

[Marked TNT](../js/LevelManager.js) reaches one grid spacing along the longer axis plus one pixel. Diagonal neighbors can fall outside that circle. On level 4, the first charge has a 98.36 px radius. The charge 29 px above it extends the chain to diagonals 101.58 px from the original impact.

Ordinary red bundles use [an 80 px radius](../js/Brick.js). The generated level 50 value of 305 px is currently unused. Applying that value would extend the blast across several columns. Treat radius changes as balance changes and replay late boards before adopting them.

## Next experiments, in priority order

1. **Sticky sap.** A one-use catch holds the ball for a short re-aim. Try it on the sun gate and measure whether players aim deliberately for the switch. Release automatically after a short timeout.
2. **Paired vine tunnels.** Send the ball between visibly paired openings, preserving speed. Preview the exit direction and prevent immediate re-entry. Start with one pair.
3. **Echo fruit.** A pulse reveals every mist pane and highlights linked switches for one rally. Test whether this helps players learn the symbols without making the drop necessary.
4. **Bamboo shutters.** Open a shortcut on a readable rhythm. Telegraph closure and wait for an overlapping ball to leave. Keep a second path open.

These are proposals. Test one at a time. Avoid stacking a new field, moving obstacle and higher speed in the same lesson.

## Tuning and evidence

[Generator settings](../config/level-generator-config.json) own the base speed and level increments. Run `bun config/level-generator.js` after changing them. [Bonus definitions](../config/bonuses-config.json) own gift unlocks. [Special placements](../js/campaign-specials.js) use the configured grid. [Engine measurements](engine-baseline.md) track actual results.

The first human playtest should check whether players can explain why glass sometimes bounces, identify the sun before hitting a gate, and distinguish pull from push before the ball enters a ring.
